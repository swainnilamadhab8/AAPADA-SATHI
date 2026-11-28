import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Calendar, Camera, MapPin, Shield } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import {
  BackendErrorCard,
  BackendLoadingCard,
  LiveBackendBanner,
} from '../components/BackendStateView';
import { StaffEvidenceImage } from '../components/StaffEvidenceImage';
import { StaffPageHeader } from '../components/StaffPageHeader';
import { StatusBadge } from '../components/StatusBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  backendStatusTone,
  fetchLiveStaffReportById,
  formatBackendCategory,
  formatBackendStatus,
  getLiveStaffEvidenceImageUrl,
  type BackendStaffReportDetail,
} from '../services/staffBackendService';

export function ReportDetailPlaceholder() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { canAccessRoute } = useStaffAuth();

  const [report, setReport] = useState<BackendStaffReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(
    null
  );

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorState(null);
    const res = await fetchLiveStaffReportById(decodeURIComponent(id));
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setReport(res.report);
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const canViewReportsList = canAccessRoute('/demo-staff/reports');

  return (
    <StaffLayout
      pageTitle={report ? `Report ${report.referenceId}` : 'Report Details'}
      breadcrumb="Report Details"
    >
      <div className="flex items-center gap-4 flex-wrap">
        {canViewReportsList && (
          <button
            type="button"
            onClick={() => navigate('/demo-staff/reports')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to My Work Queue
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate('/demo-staff')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Dashboard
        </button>
      </div>

      {loading ? (
        <BackendLoadingCard />
      ) : errorState ? (
        <BackendErrorCard
          error={errorState.error}
          status={errorState.status}
          onRetry={() => void loadDetail()}
        />
      ) : !report ? (
        <div className="staff-card p-8 text-center text-sm text-slate-600">
          Report not found.
        </div>
      ) : (
        <div className="space-y-5">
          <StaffPageHeader
            title={report.title}
            subtitle={`${report.referenceId} • ${formatBackendCategory(report.category)} • ${new Date(
              report.submittedAt
            ).toLocaleString()}`}
            badgeLabel="LIVE BACKEND"
          />

          <LiveBackendBanner subtitle={`Record ID: ${report.id}`} />

          <section className="staff-card p-5 space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge
                label={`Status: ${formatBackendStatus(report.status)}`}
                tone={backendStatusTone(report.status)}
              />
              <StatusBadge label={formatBackendCategory(report.category)} tone="neutral" />
            </div>

            <div className="space-y-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Full Report Description
              </h3>
              <p className="text-sm text-slate-800 leading-relaxed">
                {report.description || 'Not provided'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg bg-slate-50 border border-slate-200 p-4 text-xs text-slate-700">
              <p className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Location:</strong> {report.locationLabel || 'Not provided'}
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Coordinates:</strong>{' '}
                  {typeof report.latitude === 'number' && typeof report.longitude === 'number'
                    ? `${report.latitude}, ${report.longitude}`
                    : 'Not provided'}
                </span>
              </p>
              <p className="flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Department:</strong>{' '}
                  {report.assignedDepartment || 'Not provided'}
                </span>
              </p>
            </div>
          </section>

          <section className="staff-card p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Camera className="h-4 w-4 text-blue-700" aria-hidden="true" />
              <span>Uploaded Evidence ({report.evidence?.length || 0})</span>
            </h3>
            {report.evidence && report.evidence.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {report.evidence.map((ev) => (
                  <div
                    key={ev.fileName}
                    className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50"
                  >
                    <StaffEvidenceImage
                      src={getLiveStaffEvidenceImageUrl(report.id, ev.fileName)}
                      alt={ev.fileName}
                      fileName={ev.fileName}
                    />
                    <div className="p-2.5 text-[11px] text-slate-600 flex justify-between">
                      <span className="truncate font-medium">{ev.fileName}</span>
                      <span>{Math.round(ev.sizeBytes / 1024)} KB</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-600 bg-slate-50 rounded-lg border border-slate-200 p-3.5">
                Not provided
              </p>
            )}
          </section>
        </div>
      )}
    </StaffLayout>
  );
}
