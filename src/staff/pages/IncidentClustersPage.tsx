import { useCallback, useEffect, useState } from 'react';
import { Layers, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchStaffClusters,
  formatBackendCategory,
  formatClusterStatus,
  type StaffIncidentCluster,
} from '../services/staffBackendService';

export function IncidentClustersPage() {
  const navigate = useNavigate();
  const [clusters, setClusters] = useState<StaffIncidentCluster[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const res = await fetchStaffClusters();
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setClusters(res.clusters);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  return (
    <StaffLayout pageTitle="Incident Clusters" breadcrumb="Incident Clusters">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-1">
        <div className="flex items-center gap-2">
          <Layers className="h-5 w-5 text-indigo-700" aria-hidden="true" />
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            Possible Related Incidents
          </h1>
        </div>
        <p className="text-sm text-slate-600">
          Groups multiple citizen reports that likely describe the same incident. Original reports remain separate and are never deleted or auto-merged.
        </p>
      </section>

      {loading && <BackendLoadingCard message="Analyzing related reports..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && clusters.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-1">
          <p className="text-base font-bold text-slate-900">No repeated incident clusters detected</p>
          <p className="text-sm text-slate-600">
            When multiple reports describe a similar issue in the same area, they will be grouped here automatically.
          </p>
        </div>
      )}

      {!loading && !errorState && clusters.length > 0 && (
        <div className="space-y-4">
          {clusters.map((cl) => (
            <section
              key={cl.clusterId}
              className="rounded-2xl border border-indigo-200 bg-white p-4 sm:p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={cl.highestPriority} />
                    <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-bold text-indigo-900">
                      {cl.reportCount} related reports
                    </span>
                    {typeof cl.pendingCount === 'number' && (
                      <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-semibold text-blue-900">
                        {cl.pendingCount} pending
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {formatBackendCategory(cl.category)} • {formatClusterStatus(cl.status)}
                    </span>
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">{cl.title}</h2>
                  <p className="text-sm text-slate-700">{cl.summary}</p>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                      {cl.locationLabel}
                    </span>
                    <span>
                      Last reported:{' '}
                      {new Date(cl.latestSubmittedAt).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate(`/demo-staff/clusters/${encodeURIComponent(cl.clusterId)}`)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-800 shrink-0"
                >
                  Open Incident
                </button>
              </div>
            </section>
          ))}
        </div>
      )}
    </StaffLayout>
  );
}
