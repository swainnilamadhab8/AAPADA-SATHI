import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Crosshair,
  Image as ImageIcon,
  MapPin,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  validatePhotoFile,
  type DamageCategory,
  type PhotoEvidenceMetadata,
  type UploadedPhoto,
} from '../../services/damageReportService';
import { validatePhotoWithBackend } from '../../services/photoValidationService';
import { extractClientPhotoExif } from '../../utils/exifClient';
import { Button, Card, FieldVoiceHelp, StatusBadge } from '../ui';

export interface GeotaggedPhotoCaptureProps {
  category: DamageCategory;
  photos: UploadedPhoto[];
  photoMeta: PhotoEvidenceMetadata | null;
  onChange: (photos: UploadedPhoto[], meta: PhotoEvidenceMetadata | null) => void;
  error?: string;
}

function getDeviceLocation(): Promise<{
  latitude: number;
  longitude: number;
  accuracy: number | null;
  capturedAt: string;
} | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy:
            typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
              ? Math.round(pos.coords.accuracy)
              : null,
          capturedAt: new Date(pos.timestamp || Date.now()).toISOString(),
        });
      },
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
    );
  });
}

export function GeotaggedPhotoCapture({
  category,
  photos,
  photoMeta,
  onChange,
  error,
}: GeotaggedPhotoCaptureProps) {
  const { language, t } = useLanguage();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const retakeInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const [targetId, setTargetId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const copy =
    language === 'or'
      ? {
          title: 'ଜିଓଟ୍ୟାଗ୍ କ୍ଷତି ଫଟୋ (ବାଧ୍ୟତାମୂଳକ)',
          enHelp: 'Take or upload a clear damage photo with GPS location enabled.',
          orHelp: 'GPS ଲୋକେସନ୍ ଅନ୍ ରଖି କ୍ଷତିର ସ୍ପଷ୍ଟ ଫଟୋ ଉଠାନ୍ତୁ କିମ୍ବା ଅପଲୋଡ୍ କରନ୍ତୁ।',
          takePhoto: 'କ୍ୟାମେରାରେ ଫଟୋ ଉଠାନ୍ତୁ',
          uploadPhoto: 'ଗ୍ୟାଲେରୀରୁ ଫଟୋ ବାଛନ୍ତୁ',
          retake: 'ପୁନଃ ଫଟୋ ଉଠାନ୍ତୁ',
          replace: 'ବଦଳାନ୍ତୁ',
          remove: 'ହଟାନ୍ତୁ',
          verifiedGps: 'GPS ଲୋକେସନ୍ ମିଳିଛି',
          missingGps: 'GPS ଲୋକେସନ୍ ମିଳିନାହିଁ',
          gpsGuideTitle: 'ଲୋକେସନ୍ ତଥ୍ୟ ଆବଶ୍ୟକ',
          gpsGuideBody:
            'ଏହି ଫଟୋରେ GPS ତଥ୍ୟ ନାହିଁ। ଦୟାକରି ଆପଣଙ୍କ ବ୍ରାଉଜର୍/ଫୋନ୍ ଲୋକେସନ୍ ଅନୁମତି ଅନ୍ କରନ୍ତୁ ଏବଂ "ବର୍ତ୍ତମାନର GPS ଲୋକେସନ୍ ନିଅନ୍ତୁ" ବଟନ୍ ଦବାନ୍ତୁ କିମ୍ବା ଲୋକେସନ୍ ଟ୍ୟାଗ୍ ଅନ୍ ଥିବା ଫଟୋ ଅପଲୋଡ୍ କରନ୍ତୁ।',
          captureGpsBtn: 'ବର୍ତ୍ତମାନର GPS ଲୋକେସନ୍ ନିଅନ୍ତୁ',
          coordsLabel: 'ସ୍ଥାନ (GPS)',
          accuracyLabel: 'ସଠିକତା',
          timeLabel: 'ସମୟ',
          sourceExif: 'ଫଟୋ EXIF GPS',
          sourceDevice: 'ଡିଭାଇସ୍ GPS',
          processing: 'ଫଟୋ ଓ ଲୋକେସନ୍ ଯାଞ୍ଚ ହେଉଛି...',
        }
      : {
          title: 'Geotagged Damage Photo (Required)',
          enHelp: 'Take or upload a clear damage photo with GPS location enabled.',
          orHelp: 'GPS ଲୋକେସନ୍ ଅନ୍ ରଖି କ୍ଷତିର ସ୍ପଷ୍ଟ ଫଟୋ ଉଠାନ୍ତୁ କିମ୍ବା ଅପଲୋଡ୍ କରନ୍ତୁ।',
          takePhoto: 'Take Photo with Camera',
          uploadPhoto: 'Upload Photo from Device',
          retake: 'Retake',
          replace: 'Replace',
          remove: 'Remove',
          verifiedGps: 'GPS Location Captured',
          missingGps: 'GPS Location Missing',
          gpsGuideTitle: 'Location Permission or Geotagged Photo Needed',
          gpsGuideBody:
            'This photo does not contain embedded GPS coordinates and device location was not captured. Please allow location permission in your browser/phone settings and tap "Capture Current GPS Location", or upload a camera photo with location tags enabled.',
          captureGpsBtn: 'Capture Current GPS Location',
          coordsLabel: 'Coordinates',
          accuracyLabel: 'GPS Accuracy',
          timeLabel: 'Capture Time',
          sourceExif: 'Photo EXIF GPS',
          sourceDevice: 'Device GPS',
          processing: 'Checking photo & GPS location...',
        };

  const processFiles = async (fileList: FileList | null, replaceTargetId?: string) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);
    setBusy(true);

    try {
      const file = fileList[0];
      const fileErr = validatePhotoFile(file);
      if (fileErr === 'invalid_type') {
        setLocalError(t.damageReport.invalidTypeError);
        return;
      }
      if (fileErr === 'too_large') {
        setLocalError(t.damageReport.tooLargeError);
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      const [clientExif, validation] = await Promise.all([
        extractClientPhotoExif(file),
        validatePhotoWithBackend({ file, category, mode: 'damage_report' }),
      ]);

      if (validation.status === 'ERROR') {
        URL.revokeObjectURL(previewUrl);
        setLocalError(t.photoValidation.invalidCorruptedMsg);
        return;
      }

      let nextMeta: PhotoEvidenceMetadata;
      if (
        clientExif.gpsDetected &&
        typeof clientExif.latitude === 'number' &&
        typeof clientExif.longitude === 'number'
      ) {
        nextMeta = {
          latitude: clientExif.latitude,
          longitude: clientExif.longitude,
          capturedAt: clientExif.capturedAt || new Date(file.lastModified || Date.now()).toISOString(),
          gpsAccuracyMeters: null,
          gpsSource: 'exif',
        };
      } else {
        const devicePos = await getDeviceLocation();
        if (devicePos) {
          nextMeta = {
            latitude: devicePos.latitude,
            longitude: devicePos.longitude,
            capturedAt: clientExif.capturedAt || devicePos.capturedAt,
            gpsAccuracyMeters: devicePos.accuracy,
            gpsSource: 'browser_geolocation',
          };
        } else {
          nextMeta = {
            latitude: null,
            longitude: null,
            capturedAt: clientExif.capturedAt || null,
            gpsAccuracyMeters: null,
            gpsSource: 'none',
          };
        }
      }

      const newPhoto: UploadedPhoto = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        fileName: file.name,
        sizeBytes: file.size,
        mimeType: file.type,
        previewUrl,
        status: 'ready',
        validation,
        aiAdvice: {
          available: !validation.aiUnavailable,
          relevant: validation.aiObservation
            ? validation.aiObservation.relevance === 'relevant'
            : undefined,
          clarityOk: !validation.warnings.includes('BLURRY_OR_POOR_QUALITY'),
          message: validation.aiObservation?.reason,
          exif: {
            gpsDetected: nextMeta.gpsSource !== 'none',
            capturedAt: nextMeta.capturedAt,
            metadataStatus: clientExif.metadataStatus,
          },
        },
      };

      let nextPhotos: UploadedPhoto[];
      if (replaceTargetId) {
        nextPhotos = photos.map((p) => {
          if (p.id === replaceTargetId) {
            URL.revokeObjectURL(p.previewUrl);
            return newPhoto;
          }
          return p;
        });
      } else {
        photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
        nextPhotos = [newPhoto];
      }

      onChange(nextPhotos, nextMeta);
    } finally {
      setBusy(false);
    }
  };

  const handleCaptureGpsNow = async () => {
    setGpsBusy(true);
    setLocalError(null);
    const pos = await getDeviceLocation();
    setGpsBusy(false);
    if (!pos) {
      setLocalError(copy.gpsGuideBody);
      return;
    }
    onChange(photos, {
      latitude: pos.latitude,
      longitude: pos.longitude,
      capturedAt: photoMeta?.capturedAt || pos.capturedAt,
      gpsAccuracyMeters: pos.accuracy,
      gpsSource: 'browser_geolocation',
    });
  };

  const handleRemove = (id: string) => {
    const target = photos.find((p) => p.id === id);
    if (target) URL.revokeObjectURL(target.previewUrl);
    onChange([], null);
  };

  const hasValidGps =
    photoMeta !== null &&
    typeof photoMeta.latitude === 'number' &&
    Number.isFinite(photoMeta.latitude) &&
    typeof photoMeta.longitude === 'number' &&
    Number.isFinite(photoMeta.longitude);

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-bold text-navy-900">
          {copy.title} <span className="text-red-600">*</span>
        </label>
        <FieldVoiceHelp
          label={copy.title}
          enGuidance={copy.enHelp}
          orGuidance={copy.orHelp}
        />
      </div>

      {/* Hidden inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void processFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void processFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={retakeInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void processFiles(e.target.files, targetId ?? undefined);
          setTargetId(null);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void processFiles(e.target.files, targetId ?? undefined);
          setTargetId(null);
          e.target.value = '';
        }}
      />

      {photos.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="primary"
            fullWidth
            loading={busy}
            leftIcon={<Camera className="h-5 w-5" aria-hidden="true" />}
            onClick={() => cameraInputRef.current?.click()}
          >
            {copy.takePhoto}
          </Button>
          <Button
            type="button"
            variant="outline"
            fullWidth
            loading={busy}
            leftIcon={<ImageIcon className="h-5 w-5" aria-hidden="true" />}
            onClick={() => galleryInputRef.current?.click()}
          >
            {copy.uploadPhoto}
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {photos.map((photo) => (
            <div
              key={photo.id}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-3"
            >
              <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white">
                <img
                  src={photo.previewUrl}
                  alt={photo.fileName}
                  className="w-full max-h-60 object-cover"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge
                  label={hasValidGps ? copy.verifiedGps : copy.missingGps}
                  tone={hasValidGps ? 'success' : 'critical'}
                  icon={
                    hasValidGps ? (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    )
                  }
                />
                <span className="text-xs text-slate-500 truncate max-w-[180px]">
                  {photo.fileName}
                </span>
              </div>

              {hasValidGps && photoMeta && (
                <div className="rounded-lg bg-teal-50/70 border border-teal-200 p-2.5 text-xs text-teal-950 space-y-1">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <MapPin className="h-3.5 w-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                    <span>
                      {copy.coordsLabel}: {photoMeta.latitude?.toFixed(5)},{' '}
                      {photoMeta.longitude?.toFixed(5)} (
                      {photoMeta.gpsSource === 'exif' ? copy.sourceExif : copy.sourceDevice})
                    </span>
                  </p>
                  {photoMeta.gpsAccuracyMeters !== null && (
                    <p>
                      {copy.accuracyLabel}: ±{photoMeta.gpsAccuracyMeters} m
                    </p>
                  )}
                  {photoMeta.capturedAt && (
                    <p>
                      {copy.timeLabel}: {new Date(photoMeta.capturedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              {!hasValidGps && (
                <div className="rounded-lg bg-amber-50 border border-amber-300 p-3 space-y-2">
                  <p className="text-xs font-bold text-amber-950">{copy.gpsGuideTitle}</p>
                  <p className="text-xs text-amber-900 leading-relaxed">{copy.gpsGuideBody}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    fullWidth
                    loading={gpsBusy}
                    leftIcon={<Crosshair className="h-4 w-4 text-royal-600" aria-hidden="true" />}
                    onClick={() => void handleCaptureGpsNow()}
                  >
                    {copy.captureGpsBtn}
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  leftIcon={<Camera className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => {
                    setTargetId(photo.id);
                    retakeInputRef.current?.click();
                  }}
                >
                  {copy.retake}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => {
                    setTargetId(photo.id);
                    replaceInputRef.current?.click();
                  }}
                >
                  {copy.replace}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  leftIcon={<Trash2 className="h-4 w-4 text-red-600" aria-hidden="true" />}
                  onClick={() => handleRemove(photo.id)}
                >
                  <span className="text-red-700">{copy.remove}</span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {busy && <p className="text-xs font-medium text-royal-700">{copy.processing}</p>}
      {(localError || error) && (
        <p role="alert" className="text-xs font-semibold text-red-700">
          {localError || error}
        </p>
      )}
    </Card>
  );
}
