import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, MapPin, RefreshCw, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { Button } from '../ui';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  MAX_EMERGENCY_PHOTO_BYTES,
  MAX_EMERGENCY_PHOTOS,
  validateEmergencyPhoto,
  type EmergencyPhotoItem,
} from '../../services/emergencyReportService';
import {
  extractClientPhotoExif,
  formatDistanceLabel,
  haversineDistanceMeters,
} from '../../utils/exifClient';
import { validatePhotoWithBackend } from '../../services/photoValidationService';
import { PhotoValidationPanel } from './PhotoValidationPanel';

export interface GuestPhotoUploaderProps {
  photos: EmergencyPhotoItem[];
  onChange: (photos: EmergencyPhotoItem[]) => void;
  category?: string;
  reportLocation?: { latitude?: number; longitude?: number };
  onReviewCategory?: () => void;
  onReviewLocation?: () => void;
  disabled?: boolean;
}

const MAX_DIMENSION = 1600;
const COMPRESS_THRESHOLD_BYTES = 1.2 * 1024 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Re-encodes image through an offscreen canvas to strip EXIF/GPS metadata
 * and downscale oversized photos while keeping them clear for verification.
 */
async function sanitizeAndCompressPhoto(file: File): Promise<File> {
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('image_load_failed'));
        el.src = objectUrl;
      });

      const { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) return file;

      const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const outputMime =
        file.type === 'image/webp'
          ? 'image/webp'
          : file.type === 'image/png' && file.size <= COMPRESS_THRESHOLD_BYTES
            ? 'image/png'
            : 'image/jpeg';

      const quality = file.size > COMPRESS_THRESHOLD_BYTES ? 0.82 : 0.9;
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, outputMime, quality)
      );
      if (!blob) return file;

      const ext = outputMime === 'image/webp' ? 'webp' : outputMime === 'image/png' ? 'png' : 'jpg';
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'incident-photo';
      return new File([blob], `${baseName}.${ext}`, {
        type: outputMime,
        lastModified: Date.now(),
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return file;
  }
}

export function GuestPhotoUploader({
  photos,
  onChange,
  category = 'other_urgent',
  reportLocation,
  onReviewCategory,
  onReviewLocation,
  disabled = false,
}: GuestPhotoUploaderProps) {
  const { t } = useLanguage();
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetIdRef = useRef<string | null>(null);
  const photosRef = useRef<EmergencyPhotoItem[]>(photos);

  const [errorMsg, setErrorMsg] = useState<string | undefined>();
  const [processing, setProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  photosRef.current = photos;

  useEffect(() => {
    return () => {
      for (const item of photosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const runValidationForItem = async (item: EmergencyPhotoItem) => {
    const result = await validatePhotoWithBackend({
      file: item.file,
      category,
      reportLocation,
      mode: 'guest_emergency',
    });

    if (result.status === 'ERROR') {
      URL.revokeObjectURL(item.previewUrl);
      setErrorMsg(t.photoValidation.invalidCorruptedMsg);
      onChange(photosRef.current.filter((p) => p.id !== item.id));
      return;
    }

    onChange(
      photosRef.current.map((p) =>
        p.id === item.id ? { ...p, validation: result } : p
      )
    );
  };

  const handleIncomingFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setErrorMsg(undefined);
    const remainingSlots = MAX_EMERGENCY_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setErrorMsg(t.emergencyReport.maxPhotosError);
      return;
    }

    let limitHit = false;
    let firstError: string | undefined;
    const filesToProcess: File[] = [];

    for (const file of incoming) {
      const validation = validateEmergencyPhoto(file);
      if (validation === 'invalid_type') {
        firstError ??= t.emergencyReport.invalidTypeError;
        continue;
      }
      if (validation === 'too_large') {
        firstError ??= t.emergencyReport.tooLargeError;
        continue;
      }
      if (filesToProcess.length >= remainingSlots) {
        limitHit = true;
        continue;
      }
      filesToProcess.push(file);
    }

    if (limitHit && !firstError) {
      firstError = t.emergencyReport.maxPhotosError;
    }

    if (filesToProcess.length === 0) {
      if (firstError) setErrorMsg(firstError);
      return;
    }

    setProcessing(true);
    try {
      const nextItems: EmergencyPhotoItem[] = [];
      for (const rawFile of filesToProcess) {
        const exif = await extractClientPhotoExif(rawFile);
        // Preserve original file when within size limit so EXIF/XMP/C2PA provenance & pixel integrity stay intact for backend detection
        const cleanFile =
          rawFile.size <= MAX_EMERGENCY_PHOTO_BYTES
            ? rawFile
            : await sanitizeAndCompressPhoto(rawFile);
        nextItems.push({
          id: `emg-photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file: cleanFile,
          fileName: cleanFile.name,
          sizeBytes: cleanFile.size,
          previewUrl: URL.createObjectURL(cleanFile),
          exif,
          validation: {
            status: 'VALIDATING',
            warnings: [],
            gpsUnavailable: !exif.gpsDetected,
            aiUnavailable: false,
          },
        });
      }
      const combined = [...photos, ...nextItems];
      photosRef.current = combined;
      onChange(combined);
      if (firstError) setErrorMsg(firstError);
      for (const item of nextItems) {
        void runValidationForItem(item);
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleReplaceFile = async (file: File | undefined) => {
    const targetId = replaceTargetIdRef.current;
    replaceTargetIdRef.current = null;
    if (!file || !targetId) return;

    setErrorMsg(undefined);
    const validation = validateEmergencyPhoto(file);
    if (validation === 'invalid_type') {
      setErrorMsg(t.emergencyReport.invalidTypeError);
      return;
    }
    if (validation === 'too_large') {
      setErrorMsg(t.emergencyReport.tooLargeError);
      return;
    }

    setProcessing(true);
    try {
      const exif = await extractClientPhotoExif(file);
      const cleanFile =
        file.size <= MAX_EMERGENCY_PHOTO_BYTES
          ? file
          : await sanitizeAndCompressPhoto(file);
      const nextUrl = URL.createObjectURL(cleanFile);
      let replacedItem: EmergencyPhotoItem | null = null;
      const updated = photos.map((item) => {
        if (item.id !== targetId) return item;
        URL.revokeObjectURL(item.previewUrl);
        replacedItem = {
          id: item.id,
          file: cleanFile,
          fileName: cleanFile.name,
          sizeBytes: cleanFile.size,
          previewUrl: nextUrl,
          exif,
          validation: {
            status: 'VALIDATING',
            warnings: [],
            gpsUnavailable: !exif.gpsDetected,
            aiUnavailable: false,
          },
        };
        return replacedItem;
      });
      photosRef.current = updated;
      onChange(updated);
      if (replacedItem) {
        void runValidationForItem(replacedItem);
      }
    } finally {
      setProcessing(false);
    }
  };

  const handleRemove = (id: string) => {
    setErrorMsg(undefined);
    const target = photos.find((item) => item.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(photos.filter((item) => item.id !== id));
  };

  const counterText = t.emergencyReport.selectedCountLabel
    .replace('{count}', String(photos.length))
    .replace('{max}', String(MAX_EMERGENCY_PHOTOS));

  const isBusy = disabled || processing;

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-navy-900 flex items-center gap-2">
            <Camera className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
            <span>{t.emergencyReport.photoSectionTitle}</span>
          </h3>
          <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
            {t.emergencyReport.photoSectionSubtitle}
          </p>
        </div>
        <span className="shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-navy-900 border border-slate-200">
          {counterText}
        </span>
      </div>

      {/* Hidden inputs for gallery, camera capture, and single-photo replace */}
      <input
        ref={galleryInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        disabled={isBusy}
        onChange={(e) => {
          if (e.target.files) void handleIncomingFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        disabled={isBusy}
        onChange={(e) => {
          if (e.target.files) void handleIncomingFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        disabled={isBusy}
        onChange={(e) => {
          void handleReplaceFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {photos.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isBusy) setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            if (!isBusy && e.dataTransfer.files) {
              void handleIncomingFiles(e.dataTransfer.files);
            }
          }}
          className={[
            'rounded-xl border-2 border-dashed p-5 text-center space-y-3 transition-colors',
            dragActive
              ? 'border-royal-600 bg-royal-50/40'
              : 'border-slate-300 bg-slate-50/70',
          ].join(' ')}
        >
          <div className="mx-auto h-11 w-11 rounded-full bg-royal-50 text-royal-600 flex items-center justify-center">
            <ImagePlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-navy-900">{t.emergencyReport.uploadBoxTitle}</p>
            <p className="text-xs text-slate-600">{t.emergencyReport.uploadBoxDesc}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={isBusy}
              leftIcon={<Upload className="h-4 w-4" aria-hidden="true" />}
              onClick={() => galleryInputRef.current?.click()}
            >
              {t.emergencyReport.choosePhotosBtn}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={isBusy}
              leftIcon={<Camera className="h-4 w-4" aria-hidden="true" />}
              onClick={() => cameraInputRef.current?.click()}
            >
              {t.emergencyReport.takePhotoBtn}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-4">
            {photos.map((photo, index) => {
              const gpsStatus = photo.exif?.gpsStatus ?? 'GPS_NOT_FOUND';
              const hasReportCoords =
                typeof reportLocation?.latitude === 'number' &&
                typeof reportLocation?.longitude === 'number';
              const distanceMeters =
                gpsStatus === 'GPS_FOUND' &&
                hasReportCoords &&
                typeof photo.exif?.latitude === 'number' &&
                typeof photo.exif?.longitude === 'number'
                  ? haversineDistanceMeters(
                      photo.exif.latitude,
                      photo.exif.longitude,
                      reportLocation.latitude as number,
                      reportLocation.longitude as number
                    )
                  : null;

              return (
                <div
                  key={photo.id}
                  className="w-full min-w-0 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs"
                >
                  {/* Photo Preview */}
                  <div className="relative w-full aspect-video bg-slate-100">
                    <img
                      src={photo.previewUrl}
                      alt={`${photo.fileName} (${index + 1})`}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-md text-xs font-bold bg-navy-900/80 text-white">
                      #{index + 1}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 space-y-3 min-w-0">
                    {/* Filename & Size */}
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-bold text-navy-900 break-all leading-snug">
                        {photo.fileName}
                      </p>
                      <p className="text-xs text-slate-500">{formatFileSize(photo.sizeBytes)}</p>
                    </div>

                    {/* GPS Metadata Status */}
                    {gpsStatus === 'GPS_FOUND' &&
                    photo.exif?.latitude !== null &&
                    photo.exif?.longitude !== null ? (
                      <div className="w-full rounded-xl border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-950 space-y-1">
                        <p className="font-bold flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                          <span>{t.photoValidation.gpsFoundTitle}</span>
                        </p>
                        <p className="font-mono text-[11px] text-emerald-900">
                          {t.photoValidation.gpsLatitudeLabel}: {photo.exif?.latitude}
                        </p>
                        <p className="font-mono text-[11px] text-emerald-900">
                          {t.photoValidation.gpsLongitudeLabel}: {photo.exif?.longitude}
                        </p>
                        {distanceMeters !== null && (
                          <p className="text-[11px] font-semibold pt-0.5">
                            {distanceMeters <= 500
                              ? `GPS_MATCH (${formatDistanceLabel(distanceMeters)})`
                              : distanceMeters <= 2000
                                ? `MANUAL_REVIEW (${formatDistanceLabel(distanceMeters)})`
                                : `GPS_MISMATCH (${formatDistanceLabel(distanceMeters)})`}
                          </p>
                        )}
                      </div>
                    ) : gpsStatus === 'GPS_READ_ERROR' ? (
                      <div className="w-full rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950 space-y-0.5">
                        <p className="font-bold">{t.photoValidation.gpsReadErrorTitle}</p>
                        <p className="text-amber-900">{t.photoValidation.gpsReadErrorMsg}</p>
                      </div>
                    ) : (
                      <div className="w-full rounded-xl border border-royal-200 bg-royal-50/70 p-2.5 text-xs text-royal-950 flex items-start gap-2">
                        <MapPin className="h-4 w-4 text-royal-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="leading-relaxed break-words">
                          {t.photoValidation.gpsUnavailableMsg}
                        </span>
                      </div>
                    )}

                    {/* Full-width Validation Status / Warning Panel */}
                    <PhotoValidationPanel
                      validation={photo.validation}
                      showGpsUnavailable={false}
                      onReplace={() => {
                        replaceTargetIdRef.current = photo.id;
                        replaceInputRef.current?.click();
                      }}
                      onRetake={() => cameraInputRef.current?.click()}
                      onRetry={() => void runValidationForItem(photo)}
                      onReviewCategory={onReviewCategory}
                      onReviewLocation={onReviewLocation}
                    />

                    {/* Responsive Action Buttons */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        className="flex-1 min-w-[130px]"
                        disabled={isBusy}
                        leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                        onClick={() => {
                          replaceTargetIdRef.current = photo.id;
                          replaceInputRef.current?.click();
                        }}
                      >
                        {t.damageReport.replacePhotoBtn}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="md"
                        className="flex-1 min-w-[130px] text-red-700 border-red-200 hover:bg-red-50"
                        disabled={isBusy}
                        leftIcon={<Trash2 className="h-4 w-4 text-red-600" aria-hidden="true" />}
                        onClick={() => handleRemove(photo.id)}
                      >
                        {t.damageReport.removePhotoBtn}
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {photos.length < MAX_EMERGENCY_PHOTOS && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={isBusy}
                leftIcon={<ImagePlus className="h-4 w-4" aria-hidden="true" />}
                onClick={() => galleryInputRef.current?.click()}
              >
                {t.emergencyReport.addAnotherBtn}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="md"
                disabled={isBusy}
                leftIcon={<Camera className="h-4 w-4" aria-hidden="true" />}
                onClick={() => cameraInputRef.current?.click()}
              >
                {t.emergencyReport.takePhotoBtn}
              </Button>
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
        <ShieldCheck className="h-3.5 w-3.5 text-teal-600 shrink-0" aria-hidden="true" />
        <span>{t.emergencyReport.photoPrivacyNote}</span>
      </p>
    </div>
  );
}
