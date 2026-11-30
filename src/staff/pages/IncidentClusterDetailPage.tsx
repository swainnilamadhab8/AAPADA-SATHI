import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  addReportToCluster,
  confirmStaffCluster,
  fetchStaffClusterDetail,
  formatBackendCategory,
  formatBackendStatus,
  formatClusterStatus,
  removeReportFromCluster,
  updateStaffCluster,
  type ClusterStatus,
  type StaffIncidentCluster,
} from '../services/staffBackendService';

const STATUS_OPTIONS: Array<{ value: ClusterStatus; label: string }> = [
  { value: 'potential_cluster', label: 'Potential Cluster' },
  { value: 'under_staff_review', label: 'Under Staff Review' },
  { value: 'confirmed_incident', label: 'Confirmed Incident' },
  { value: 'monitoring', label: 'Monitoring' },
  { value: 'resolved', label: 'Resolved' },
];

export function IncidentClusterDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [cluster, setCluster] = useState<StaffIncidentCluster | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [titleInput, setTitleInput] = useState('');
  const [statusInput, setStatusInput] = useState<ClusterStatus>('potential_cluster');
  const [noteInput, setNoteInput] = useState('');
  const [selectedAddId, setSelectedAddId] = useState('');

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setErrorState(null);
    const res = await fetchStaffClusterDetail(id);
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setCluster(res.cluster);
    setTitleInput(res.cluster.title || '');
    setStatusInput((res.cluster.status as ClusterStatus) || 'potential_cluster');
    if (res.cluster.availableToAdd && res.cluster.availableToAdd.length > 0) {
      setSelectedAddId(res.cluster.availableToAdd[0].id);
    }
  }, [id]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleConfirm = async () => {
    if (!cluster || busy) return;
    setBusy(true);
    setMsg(null);
    const res = await confirmStaffCluster(cluster.clusterId, noteInput.trim() || undefined);
    setBusy(false);
    if (!res.ok) {
      setMsg({ type: 'err', text: res.error });
      return;
    }
    setMsg({ type: 'ok', text: 'Cluster relationship confirmed and logged.' });
    setNoteInput('');
    void loadDetail();
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cluster || busy) return;
    setBusy(true);
    setMsg(null);
    const res = await updateStaffCluster(cluster.clusterId, {
      title: titleInput.trim() !== cluster.title ? titleInput.trim() : undefined,
      status: statusInput !== cluster.status ? statusInput : undefined,
      note: noteInput.trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setMsg({ type: 'err', text: res.error });
      return;
    }
    setNoteInput('');
    setMsg({ type: 'ok', text: 'Cluster updated and recorded in audit history.' });
    void loadDetail();
  };

  const handleRemoveReport = async (reportId: string) => {
    if (!cluster || busy) return;
    setBusy(true);
    setMsg(null);
    const res = await removeReportFromCluster(
      cluster.clusterId,
      reportId,
      'Removed by staff as separate/unrelated incident.'
    );
    setBusy(false);
    if (!res.ok) {
      setMsg({ type: 'err', text: res.error });
      return;
    }
    setMsg({
      type: 'ok',
      text: `Report ${reportId} removed from cluster (original report preserved).`,
    });
    void loadDetail();
  };

  const handleAddReport = async () => {
    if (!cluster || !selectedAddId || busy) return;
    setBusy(true);
    setMsg(null);
    const res = await addReportToCluster(
      cluster.clusterId,
      selectedAddId,
      'Manually linked by staff.'
    );
    setBusy(false);
    if (!res.ok) {
      setMsg({ type: 'err', text: res.error });
      return;
    }
    setMsg({ type: 'ok', text: `Report ${selectedAddId} linked to this cluster.` });
    void loadDetail();
  };

  const members = cluster?.memberReports || cluster?.reports || [];

  return (
    <StaffLayout pageTitle="Incident Cluster" breadcrumb="Cluster Detail">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/demo-staff/clusters')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Clusters
        </button>
        {cluster && (
          <span className="text-xs font-mono font-bold text-slate-600">
            {cluster.clusterId}
          </span>
        )}
      </div>

      {loading && <BackendLoadingCard message="Loading incident cluster..." />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadDetail()}
        />
      )}

      {!loading && !errorState && cluster && (
        <div className="space-y-5">
          {/* Incident Summary */}
          <section className="rounded-2xl border border-indigo-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={cluster.highestPriority} />
                  <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-xs font-bold text-indigo-900">
                    {cluster.reportCount} related reports
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                    {formatClusterStatus(cluster.status)}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                  {cluster.title}
                </h1>
                <p className="text-sm text-slate-700">{cluster.summary}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                    {cluster.locationLabel}
                    {cluster.district ? `, ${cluster.district}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Layers className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                    {formatBackendCategory(cluster.category)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    Latest:{' '}
                    {new Date(cluster.latestSubmittedAt).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy || cluster.status === 'confirmed_incident'}
                onClick={() => void handleConfirm()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {cluster.status === 'confirmed_incident'
                  ? 'Confirmed Incident'
                  : 'Confirm Reports Related'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-200 text-xs">
              <div className="rounded-xl bg-red-50 border border-red-200 p-2.5">
                <p className="font-semibold text-red-900">Critical</p>
                <p className="text-lg font-extrabold text-red-900">{cluster.criticalCount ?? 0}</p>
              </div>
              <div className="rounded-xl bg-orange-50 border border-orange-200 p-2.5">
                <p className="font-semibold text-orange-900">High</p>
                <p className="text-lg font-extrabold text-orange-900">{cluster.highCount ?? 0}</p>
              </div>
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-2.5">
                <p className="font-semibold text-blue-900">Pending Review</p>
                <p className="text-lg font-extrabold text-blue-900">{cluster.pendingCount ?? 0}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5">
                <p className="font-semibold text-emerald-900">Verified</p>
                <p className="text-lg font-extrabold text-emerald-900">{cluster.verifiedCount ?? 0}</p>
              </div>
            </div>
          </section>

          {msg && (
            <p
              role="alert"
              className={`rounded-xl px-4 py-2.5 text-xs font-semibold border ${
                msg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {msg.text}
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Member Reports (Preserved Individually) */}
            <div className="lg:col-span-7 space-y-3">
              <h2 className="text-base font-extrabold text-slate-900">
                Individual Citizen Reports ({members.length})
              </h2>
              {members.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                  No reports currently linked to this cluster.
                </div>
              ) : (
                members.map((rep) => (
                  <article
                    key={rep.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <PriorityBadge priority={rep.effectivePriority} />
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-800">
                          {formatBackendStatus(rep.status)}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-slate-500">
                        {rep.referenceId || rep.id}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-slate-900">{rep.title}</p>
                    {rep.description && (
                      <p className="text-xs text-slate-700 leading-relaxed">{rep.description}</p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                      <span>
                        {new Date(rep.submittedAt).toLocaleString('en-IN')} •{' '}
                        {rep.photoVerifiedStatus || 'No Photo'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRemoveReport(rep.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-60"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          Remove
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            navigate(`/demo-staff/reports/${encodeURIComponent(rep.id)}`)
                          }
                          className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                        >
                          Open Report
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>

            {/* Cluster Controls & Audit History */}
            <div className="lg:col-span-5 space-y-5">
              <form
                onSubmit={handleUpdate}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <h2 className="text-base font-extrabold text-slate-900">Cluster Controls</h2>
                <div>
                  <label htmlFor="cluster-title" className="block text-xs font-bold text-slate-700 mb-1">
                    Incident Title
                  </label>
                  <input
                    id="cluster-title"
                    type="text"
                    value={titleInput}
                    onChange={(e) => setTitleInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="cluster-status" className="block text-xs font-bold text-slate-700 mb-1">
                    Cluster Status
                  </label>
                  <select
                    id="cluster-status"
                    value={statusInput}
                    onChange={(e) => setStatusInput(e.target.value as ClusterStatus)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cluster-note" className="block text-xs font-bold text-slate-700 mb-1">
                    Internal Staff Note
                  </label>
                  <textarea
                    id="cluster-note"
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Add coordination or verification note..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  Save Cluster Changes
                </button>
              </form>

              {cluster.availableToAdd && cluster.availableToAdd.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Link Another Report to Cluster
                  </h2>
                  <div className="flex gap-2">
                    <select
                      aria-label="Select report to link"
                      value={selectedAddId}
                      onChange={(e) => setSelectedAddId(e.target.value)}
                      className="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-2 text-xs bg-white"
                    >
                      {cluster.availableToAdd.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.referenceId || r.id} — {r.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !selectedAddId}
                      onClick={() => void handleAddReport()}
                      className="inline-flex items-center gap-1 rounded-xl bg-indigo-700 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-800 shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add
                    </button>
                  </div>
                </section>
              )}

              <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">Cluster Audit History</h2>
                {!cluster.history || cluster.history.length === 0 ? (
                  <p className="text-xs text-slate-600">No history recorded yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {cluster.history
                      .slice()
                      .reverse()
                      .map((h, i) => (
                        <li
                          key={`${h.timestamp}-${i}`}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-0.5"
                        >
                          <div className="flex justify-between gap-2 font-bold text-slate-900">
                            <span>{h.action}</span>
                            <span className="font-normal text-slate-500">
                              {new Date(h.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="text-slate-700">{h.actor}</p>
                          {h.note && <p className="text-slate-800">{h.note}</p>}
                        </li>
                      ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        </div>
      )}
    </StaffLayout>
  );
}
