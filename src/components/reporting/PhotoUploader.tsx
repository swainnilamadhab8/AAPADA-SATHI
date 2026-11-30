import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Image as ImageIcon,
  Info,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  validatePhotoFile,
  type DamageCategory,
  type UploadedPhoto,
} from '../../services/damageReportService';
import { extractClientPhotoExif } from '../../utils/exifClient';
import { validatePhotoWithBackend } from '../../services/photoValidationService';
import { PhotoValidationPanel } from './PhotoValidationPanel';
import { Button, Card } from '../ui';

export interface PhotoUploaderProps {
  category: DamageCategory;
  photos: UploadedPhoto[];
  onChange: (photos: UploadedPhoto[]) => void;
}

export function PhotoUploader({ category, photos, onChange }: PhotoUploaderProps) {
  const { language, t } = useLanguage();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const [replaceId, setReplaceId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const processFiles = async (fileList: FileList | null, targetReplaceId?: string) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);

    const newItems: UploadedPhoto[] = [];
    for (const file of Array.from(fileList)) {
      const validationError = validatePhotoFile(file);
      if (validationError === 'invalid_type') {
        setErrorMsg(t.damageReport.invalidTypeError);
        continue;
      }
      if (validationError === 'too_large') {
        setErrorMsg(t.damageReport.tooLargeError);
        continue;
      }

      const previewUrl = URL.createObjectURL(file);
      const [clientExif, validation] = await Promise.all([
        extractClientPhotoExif(file),
        validatePhotoWithBackend({ file, category, mode: 'damage_report' }),
      ]);
      if (validation.status === 'ERROR') {
        URL.revokeObjectURL(previewUrl);
        setErrorMsg(t.photoValidation.invalidCorruptedMsg);
        continue;
      }
      const mergedAdvice = {
        available: !validation.aiUnavailable,
        relevant: validation.aiObservation
          ? validation.aiObservation.relevance === 'relevant'
          : undefined,
        clarityOk: !validation.warnings.includes('BLURRY_OR_POOR_QUALITY'),
        message: validation.aiObservation?.reason,
        severity: validation.aiObservation?.severity,
        confidence: validation.aiObservation?.confidence,
        suggestedCategory: validation.aiObservation?.detectedCategory as DamageCategory | undefined,
        exif: {
          gpsDetected: clientExif.gpsDetected,
          capturedAt: clientExif.capturedAt,
          metadataStatus: clientExif.metadataStatus,
        },
      };

      newItems.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        fileName: file.name,
        sizeBytes: file.size,
        mimeType: file.type,
        previewUrl,
        status: 'ready',
        aiAdvice: mergedAdvice,
        validation,
      });
    }

    if (newItems.length === 0) return;

    if (targetReplaceId) {
      const replaced = photos.map((p) => {
        if (p.id === targetReplaceId) {
          URL.revokeObjectURL(p.previewUrl);
          return newItems[0];
        }
        return p;
      });
      onChange(replaced);
    } else {
      onChange([...photos, ...newItems]);
    }
  };

  const handleRemove = (id: string) => {
    const target = photos.find((p) => p.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
    }
    onChange(photos.filter((p) => p.id !== id));
  };

  const triggerReplace = (id: string) => {
    setReplaceId(id);
    replaceInputRef.current?.click();
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 leading-relaxed">{t.damageReport.photoHelper}</p>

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
        multiple
        className="hidden"
        onChange={(e) => {
          void processFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void processFiles(e.target.files, replaceId ?? undefined);
          setReplaceId(null);
          e.target.value = '';
        }}
      />

      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="primary"
          leftIcon={<Camera className="h-5 w-5" aria-hidden="true" />}
          onClick={() => cameraInputRef.current?.click()}
        >
          {t.damageReport.cameraBtn}
        </Button>
        <Button
          variant="outline"
          leftIcon={<ImageIcon className="h-5 w-5" aria-hidden="true" />}
          onClick={() => galleryInputRef.current?.click()}
        >
          {t.damageReport.galleryBtn}
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl p-3"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {photos.length > 0 && (
        <div className="space-y-3">
          {photos.map((photo) => (
            <Card key={photo.id} className="space-y-3" padding="sm">
              <img
                src={photo.previewUrl}
                alt={photo.fileName}
                className="w-full h-44 object-cover rounded-xl border border-slate-200"
              />

              {/* Advisory AI Photo Assistance & Metadata Status */}
              <div className="rounded-xl bg-royal-50/70 border border-royal-200 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
                    <Sparkles className="h-4 w-4 text-royal-600 shrink-0" aria-hidden="true" />
                    <span>{t.damageReport.aiTitle}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-700">
                    {photo.aiAdvice?.exif?.gpsDetected
                      ? 'GPS metadata detected'
                      : 'GPS metadata not detected'}
                  </span>
                </div>
                {photo.aiAdvice?.assessment?.result && (
                  <p className="text-[11px] font-bold text-royal-800">
                    Advisory Status: {photo.aiAdvice.assessment.result}
                    {photo.aiAdvice.locationComparison?.status
                      ? ` (${photo.aiAdvice.locationComparison.status})`
                      : ''}
                  </p>
                )}
                {!photo.aiAdvice?.available ? (
                  <p className="text-xs text-slate-700 flex items-start gap-1.5">
                    <Info className="h-3.5 w-3.5 text-royal-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{t.damageReport.aiUnavailable}</span>
                  </p>
                ) : (
                  <div className="text-xs text-slate-700 space-y-1.5">
                    <p>
                      {photo.aiAdvice.message
                        ? photo.aiAdvice.message
                        : photo.aiAdvice.clarityOk === false
                          ? t.damageReport.aiUnclearMsg
                          : t.damageReport.aiRelevantMsg}
                    </p>
                    {photo.aiAdvice.recommendedDepartment && (
                      <div className="rounded-lg bg-white border border-royal-200 px-2.5 py-1.5 text-[11px] font-semibold text-navy-900">
                        {language === 'or'
                          ? `ବିଭାଗ: ${photo.aiAdvice.recommendedDepartmentOr || photo.aiAdvice.recommendedDepartment}`
                          : `Routed Dept: ${photo.aiAdvice.recommendedDepartment}`}
                        {photo.aiAdvice.departmentCode ? ` (${photo.aiAdvice.departmentCode})` : ''}
                      </div>
                    )}
                    {photo.aiAdvice.possibleDuplicate && (
                      <p className="text-amber-800 font-medium">{t.damageReport.aiDuplicateMsg}</p>
                    )}
                  </div>
                )}
              </div>

              <PhotoValidationPanel
                validation={photo.validation}
                onReplace={() => triggerReplace(photo.id)}
                onRetake={() => cameraInputRef.current?.click()}
                onRetry={() => {
                  void validatePhotoWithBackend({
                    file: photo.file,
                    category,
                    mode: 'damage_report',
                  }).then((v) => {
                    onChange(
                      photos.map((p) => (p.id === photo.id ? { ...p, validation: v } : p))
                    );
                  });
                }}
              />

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => triggerReplace(photo.id)}
                >
                  {t.damageReport.replacePhotoBtn}
                </Button>
                <Button
                  variant="ghost"
                  className="text-red-600 hover:bg-red-50"
                  leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  onClick={() => handleRemove(photo.id)}
                >
                  {t.damageReport.removePhotoBtn}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
