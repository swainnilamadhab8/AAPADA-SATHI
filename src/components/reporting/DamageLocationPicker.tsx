import React, { useState } from 'react';
import { Crosshair, MapPin } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { DamageLocation } from '../../services/damageReportService';
import { Button, Card, TextInput } from '../ui';

export interface DamageLocationPickerProps {
  value: DamageLocation;
  onChange: (loc: DamageLocation) => void;
  error?: string;
}

export function DamageLocationPicker({
  value,
  onChange,
  error,
}: DamageLocationPickerProps) {
  const { t } = useLanguage();
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'denied'>('idle');
  const [showMapGrid, setShowMapGrid] = useState(false);
  const [pinPercent, setPinPercent] = useState<{ x: number; y: number } | null>(null);

  const handleUseGps = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('denied');
      return;
    }
    setGpsStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsStatus('idle');
        onChange({
          mode: 'gps',
          locality:
            value.locality ||
            `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => setGpsStatus('denied'),
      { timeout: 8000 }
    );
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
    setPinPercent({ x, y });
    // Map tap records relative coordinates within Odisha bounding box only if user explicitly taps
    const lat = Number((19.0 + ((100 - y) / 100) * 3.0).toFixed(4));
    const lon = Number((83.5 + (x / 100) * 3.5).toFixed(4));
    onChange({
      mode: 'map',
      locality: value.locality || `${lat}, ${lon}`,
      latitude: lat,
      longitude: lon,
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 leading-relaxed">{t.damageReport.locationWhyHelps}</p>

      <div className="grid grid-cols-1 gap-2.5">
        <Button
          variant="outline"
          fullWidth
          loading={gpsStatus === 'loading'}
          leftIcon={<Crosshair className="h-5 w-5 text-royal-600" aria-hidden="true" />}
          onClick={handleUseGps}
        >
          {t.damageReport.locationUseGpsBtn}
        </Button>

        <Button
          variant="outline"
          fullWidth
          leftIcon={<MapPin className="h-5 w-5 text-teal-600" aria-hidden="true" />}
          onClick={() => setShowMapGrid((v) => !v)}
        >
          {t.damageReport.locationPickMapBtn}
        </Button>
      </div>

      {gpsStatus === 'denied' && (
        <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
          {t.shelters.locationDenied}
        </p>
      )}

      {showMapGrid && (
        <div className="space-y-2">
          <p className="text-xs text-slate-600">{t.damageReport.locationMapHint}</p>
          <div
            role="button"
            tabIndex={0}
            aria-label={t.damageReport.locationPickMapBtn}
            onClick={handleMapClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                setPinPercent({ x: 50, y: 50 });
              }
            }}
            className="relative h-48 w-full rounded-2xl border-2 border-royal-200 bg-[#E6EFF8] cursor-crosshair overflow-hidden"
          >
            <div
              className="absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #CBD5E1 1px, transparent 1px), linear-gradient(to bottom, #CBD5E1 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
              aria-hidden="true"
            />
            {pinPercent && (
              <div
                style={{ left: `${pinPercent.x}%`, top: `${pinPercent.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-full text-red-600"
              >
                <MapPin className="h-8 w-8 fill-red-600 text-white" aria-hidden="true" />
              </div>
            )}
          </div>
        </div>
      )}

      <TextInput
        label={t.damageReport.locationManualLabel}
        placeholder={t.damageReport.locationManualPlaceholder}
        required
        enableVoice
        error={error}
        value={value.locality}
        onChange={(e) =>
          onChange({
            ...value,
            mode: value.mode === 'gps' || value.mode === 'map' ? value.mode : 'manual',
            locality: e.target.value,
          })
        }
      />

      {value.locality.trim() && (
        <Card className="bg-teal-50/70 border-teal-200 space-y-1" padding="sm">
          <p className="text-xs font-bold text-teal-800">{t.damageReport.locationPreviewLabel}</p>
          <p className="text-sm font-semibold text-navy-900">{value.locality}</p>
          {typeof value.latitude === 'number' && typeof value.longitude === 'number' && (
            <p className="text-xs font-mono text-slate-600">
              {value.latitude.toFixed(4)}, {value.longitude.toFixed(4)}
            </p>
          )}
        </Card>
      )}
    </div>
  );
}
