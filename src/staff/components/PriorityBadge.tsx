import { AlertTriangle, Camera, CheckCircle2, Layers, MapPin, ShieldAlert } from 'lucide-react';
import type { BackendStaffReportSummary } from '../services/staffBackendService';
import { formatBackendCategory, formatBackendStatus } from '../services/staffBackendService';
import type { StaffPriorityLevel } from '../types/staff';

export const PRIORITY_META: Record<
  StaffPriorityLevel,
  {
    label: string;
    dot: string;
    badgeClass: string;
    cardClass: string;
    subtitle: string;
  }
> = {
  critical: {
    label: 'CRITICAL',
    dot: 'bg-red-600',
    badgeClass: 'bg-red-100 text-red-900 border-red-300',
    cardClass: 'border-red-200 bg-red-50/70 hover:border-red-400',
    subtitle: 'Immediate attention',
  },
  high: {
    label: 'HIGH',
    dot: 'bg-orange-500',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-300',
    cardClass: 'border-orange-200 bg-orange-50/70 hover:border-orange-400',
    subtitle: 'Review urgently',
  },
  medium: {
    label: 'MEDIUM',
    dot: 'bg-amber-500',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    cardClass: 'border-amber-200 bg-amber-50/70 hover:border-amber-400',
    subtitle: 'Review soon',
  },
  normal: {
    label: 'LOW',
    dot: 'bg-emerald-600',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    cardClass: 'border-emerald-200 bg-emerald-50/70 hover:border-emerald-400',
    subtitle: 'Low priority',
  },
};

export function PriorityBadge({ priority }: { priority?: StaffPriorityLevel }) {
  const level: StaffPriorityLevel = priority || 'normal';
  const meta = PRIORITY_META[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold tracking-wide ${meta.badgeClass}`}
    >
      <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function PriorityReportCard({
  report,
  onReview,
  onChangePriority,
}: {
  report: BackendStaffReportSummary;
  onReview: (report: BackendStaffReportSummary) => void;
  onChangePriority?: (report: BackendStaffReportSummary) => void;
}) {
  const priority = report.effectivePriority || 'normal';
  const sourceLabel =
    report.aiPriority?.sourceLabel ||
    (report.aiPriority?.source === 'gemini' ? 'AI assessment' : 'Rule-based assessment');
  const aiReason =
    report.staffPriorityOverride?.reason
      ? `Staff override: ${report.staffPriorityOverride.reason}`
      : report.aiPriority?.reason ||
        report.aiPriority?.explanation ||
        'Submitted for staff review based on reported details.';

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs hover:border-blue-300 transition-colors space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <PriorityBadge priority={priority} />
          <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-900">
            {formatBackendCategory(report.emergencyType || report.damageCategory || report.category)}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            {formatBackendStatus(report.status)}
          </span>
          {report.isDemoData && (
            <span className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[11px] font-bold text-purple-900">
              DEMO DATA — Not real citizen reports
            </span>
          )}
          {report.escalatedToBoth && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-xs font-semibold text-red-800">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              Escalated
            </span>
          )}
        </div>
        <span className="text-xs font-mono font-semibold text-slate-500">
          {report.referenceId || report.id}
        </span>
      </div>

      <div className="space-y-1">
        <h3 className="text-base font-bold text-slate-900 leading-snug">
          {report.title}
        </h3>
        {report.description && (
          <p className="text-sm text-slate-700 line-clamp-2 leading-relaxed">
            {report.description}
          </p>
        )}
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 flex items-start gap-2">
        <AlertTriangle
          className={`h-4 w-4 shrink-0 mt-0.5 ${
            priority === 'critical'
              ? 'text-red-600'
              : priority === 'high'
                ? 'text-orange-600'
                : priority === 'medium'
                  ? 'text-amber-600'
                  : 'text-emerald-600'
          }`}
          aria-hidden="true"
        />
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
              {sourceLabel}
            </span>
            {report.aiPriority?.insufficientInformation && (
              <span className="inline-flex items-center rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                Unclear details — human review needed
              </span>
            )}
          </div>
          <div>
            <span className="font-semibold text-slate-900">Why this priority: </span>
            <span>{aiReason}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1 font-medium text-slate-700">
            <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            {report.locationLabel || 'Odisha'}
            {report.district ? `, ${report.district}` : ''}
          </span>
          <span>
            {new Date(report.submittedAt).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
          <span className="inline-flex items-center gap-1 font-medium">
            {report.photoVerifiedStatus === 'Verified' ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-800">Photo Verified</span>
              </>
            ) : report.photoCount > 0 ? (
              <>
                <Camera className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                <span className="text-amber-800">Photo Needs Review</span>
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>No Photo</span>
              </>
            )}
          </span>
          {report.clusterSize && report.clusterSize > 1 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-indigo-800 font-semibold">
              <Layers className="h-3 w-3" aria-hidden="true" />
              {report.clusterSize} related reports
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {onChangePriority && (
            <button
              type="button"
              onClick={() => onChangePriority(report)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Change Priority
            </button>
          )}
          <button
            type="button"
            onClick={() => onReview(report)}
            className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 transition-colors"
          >
            Review Report
          </button>
        </div>
      </div>
    </article>
  );
}
