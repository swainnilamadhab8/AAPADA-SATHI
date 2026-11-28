import { useMemo, useState } from 'react';
import { Calendar, Crosshair, Info, MapPin, Minus, Plus, X } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { RecoveryCategory, RecoveryReport } from '../../services/recoveryService';
import type { UserCoordinates } from '../../services/sheltersService';
import { Button, Card, StatusBadge } from '../ui';
import {
  getRecoveryCategoryIcon,
  getRecoveryCategoryLabel,
  getRecoveryCategoryMarkerClass,
  getRecoveryStatusMeta,
  getVerificationTierMeta,
  resolveRecoveryReportText,
} from './recoveryHelpers';

export interface RecoveryMapCanvasProps {
  reports: RecoveryReport[];
  userLocation: UserCoordinates | null;
  onRecenter: () => void;
  onOpenReportDetails: (report: RecoveryReport) => void;
}

export function RecoveryMapCanvas({
  reports,
  userLocation,
  onRecenter,
  onOpenReportDetails,
}: RecoveryMapCanvasProps) {
  const { language, t } = useLanguage();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [showLegend, setShowLegend] = useState(false);

  const mappableReports = useMemo(
    () =>
      reports.filter(
        (r): r is RecoveryReport & { latitude: number; longitude: number } =>
          typeof r.latitude === 'number' && typeof r.longitude === 'number'
      ),
    [reports]
  );

  const activeCategories = useMemo(() => {
    const set = new Set<RecoveryCategory>();
    for (const r of mappableReports) set.add(r.category);
    return Array.from(set);
  }, [mappableReports]);

  const bounds = useMemo(() => {
    const lats = mappableReports.map((r) => r.latitude);
    const lons = mappableReports.map((r) => r.longitude);
    if (userLocation) {
      lats.push(userLocation.latitude);
      lons.push(userLocation.longitude);
    }
    if (lats.length === 0 || lons.length === 0) return null;

    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLon = Math.min(...lons);
    const maxLon = Math.max(...lons);

    return {
      minLat,
      latSpan: Math.max(maxLat - minLat, 0.02),
      minLon,
      lonSpan: Math.max(maxLon - minLon, 0.02),
    };
  }, [mappableReports, userLocation]);

  const projectPoint = (lat: number, lon: number) => {
    if (!bounds) return { x: 50, y: 50 };
    const baseX = 14 + ((lon - bounds.minLon) / bounds.lonSpan) * 72;
    const baseY = 84 - ((lat - bounds.minLat) / bounds.latSpan) * 68;
    const x = 50 + (baseX - 50) * zoom;
    const y = 50 + (baseY - 50) * zoom;
    return {
      x: Math.min(92, Math.max(8, x)),
      y: Math.min(88, Math.max(12, y)),
    };
  };

  const selectedReport = mappableReports.find((r) => r.id === selectedId) ?? null;
  const selectedText = selectedReport
    ? resolveRecoveryReportText(selectedReport, language)
    : null;

  return (
    <div className="space-y-3">
      <div className="relative h-96 w-full rounded-2xl border-2 border-slate-200 bg-[#E6EFF8] overflow-hidden shadow-card">
        {/* Coordinate Grid */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'linear-gradient(to right, #CBD5E1 1px, transparent 1px), linear-gradient(to bottom, #CBD5E1 1px, transparent 1px)',
            backgroundSize: `${Math.round(32 * zoom)}px ${Math.round(32 * zoom)}px`,
          }}
          aria-hidden="true"
        />

        {/* Top-Left: Legend */}
        <button
          type="button"
          onClick={() => setShowLegend((v) => !v)}
          aria-expanded={showLegend}
          className="absolute top-3 left-3 z-20 min-h-11 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
        >
          <Info className="h-4 w-4 text-teal-600" aria-hidden="true" />
          <span>{t.map.legendBtn}</span>
        </button>

        {/* Top-Right: My Location */}
        <button
          type="button"
          onClick={onRecenter}
          aria-label={t.map.recenterBtn}
          className="absolute top-3 right-3 z-20 min-h-11 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-sm text-xs font-bold text-navy-900 inline-flex items-center gap-1.5 hover:border-royal-600"
        >
          <Crosshair className="h-4 w-4 text-royal-600" aria-hidden="true" />
          <span>{t.map.recenterBtn}</span>
        </button>

        {/* Bottom-Right: Zoom Controls */}
        <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.2, Math.round((z + 0.3) * 10) / 10))}
            aria-label={t.map.zoomInLabel}
            className="h-11 w-11 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-navy-900 hover:border-royal-600"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.3) * 10) / 10))}
            aria-label={t.map.zoomOutLabel}
            className="h-11 w-11 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-center text-navy-900 hover:border-royal-600"
          >
            <Minus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* User Location Pin */}
        {userLocation && (() => {
          const pt = projectPoint(userLocation.latitude, userLocation.longitude);
          return (
            <div
              style={{ left: `${pt.x}%`, top: `${pt.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
              title={t.shelters.legendUserLocation}
            >
              <span className="h-4 w-4 rounded-full bg-royal-600 border-2 border-white shadow block ring-4 ring-royal-600/25" />
            </div>
          );
        })()}

        {/* Recovery Category Markers */}
        {mappableReports.map((report, idx) => {
          const pt = projectPoint(report.latitude, report.longitude);
          const offsetX = (idx % 3) * 1.4 - 1.4;
          const Icon = getRecoveryCategoryIcon(report.category);
          const isSelected = selectedId === report.id;
          const label = getRecoveryCategoryLabel(report.category, t);

          return (
            <button
              key={report.id}
              type="button"
              onClick={() => setSelectedId(report.id)}
              aria-label={`${label}: ${report.locality}`}
              style={{ left: `${pt.x + offsetX}%`, top: `${pt.y}%` }}
              className={[
                'absolute -translate-x-1/2 -translate-y-1/2 z-10 h-11 w-11 rounded-full border-2 shadow-md flex items-center justify-center transition-transform',
                getRecoveryCategoryMarkerClass(report.category),
                isSelected ? 'scale-125 ring-4 ring-navy-900/25' : 'hover:scale-110',
              ].join(' ')}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </button>
          );
        })}

        {/* Empty State Overlay */}
        {mappableReports.length === 0 && !userLocation && (
          <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
            <div className="bg-white/95 rounded-2xl border border-slate-200 shadow-card p-4 max-w-xs text-center space-y-1.5">
              <MapPin className="h-6 w-6 text-royal-600 mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-navy-900">{t.recovery.emptyMapTitle}</p>
              <p className="text-xs text-slate-600 leading-relaxed">{t.recovery.emptyMapDesc}</p>
            </div>
          </div>
        )}

        {/* Collapsible Legend */}
        {showLegend && (
          <div className="absolute inset-x-3 top-16 z-30 bg-white rounded-2xl border border-slate-200 shadow-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-navy-900">{t.map.legendTitle}</h3>
              <button
                type="button"
                onClick={() => setShowLegend(false)}
                aria-label={t.map.closeLabel}
                className="h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs font-medium text-slate-700">
              {activeCategories.map((cat) => {
                const Icon = getRecoveryCategoryIcon(cat);
                return (
                  <span key={cat} className="inline-flex items-center gap-2">
                    <span
                      className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${getRecoveryCategoryMarkerClass(cat)}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="truncate">{getRecoveryCategoryLabel(cat, t)}</span>
                  </span>
                );
              })}
              {userLocation && (
                <span className="inline-flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded-full bg-royal-600 shrink-0" />
                  {t.shelters.legendUserLocation}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Selected Report Bottom Card */}
      {selectedReport && selectedText && (
        <Card className="border-royal-200 space-y-3" padding="md">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="space-y-0.5">
              <span className="text-xs font-bold text-royal-600">
                {getRecoveryCategoryLabel(selectedReport.category, t)}
              </span>
              <h3 className="text-base font-bold text-navy-900 leading-snug">
                {selectedText.shortDescription}
              </h3>
            </div>
            <StatusBadge
              label={getRecoveryStatusMeta(selectedReport.status, t).label}
              tone={getRecoveryStatusMeta(selectedReport.status, t).tone}
            />
          </div>

          <div className="space-y-1 text-xs text-slate-600">
            <p className="flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>{selectedReport.locality}</span>
            </p>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{selectedReport.submittedAt}</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {selectedReport.referenceId}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <StatusBadge
              label={getVerificationTierMeta(selectedReport.verificationTier, t).label}
              tone={getVerificationTierMeta(selectedReport.verificationTier, t).tone}
            />
            <Button variant="primary" onClick={() => onOpenReportDetails(selectedReport)}>
              {t.recovery.viewDetailsBtn}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
