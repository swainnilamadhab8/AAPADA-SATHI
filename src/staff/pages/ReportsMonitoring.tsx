import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Filter, MapPin, RefreshCw, Sparkles, UserCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../auth/StaffAuthContext';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { PriorityBadge } from '../components/PriorityBadge';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchLiveStaffReports,
  formatBackendCategory,
  formatBackendStatus,
  type BackendStaffReportSummary,
} from '../services/staffBackendService';
import type { StaffPriorityLevel } from '../types/staff';

type SortMode = 'priority' | 'newest' | 'oldest';

const PRIORITY_RANK: Record<StaffPriorityLevel, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  normal: 3,
};

export function ReportsMonitoring() {
  const { session } = useStaffAuth();
  const navigate = useNavigate();
  const isGuestOfficer = session?.role === 'Operations Officer';

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('priority');

  const [reports, setReports] = useState<BackendStaffReportSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const repRes = await fetchLiveStaffReports();
    setLoading(false);
    if (!repRes.ok) {
      setErrorState({ status: repRes.status, error: repRes.error });
      return;
    }
    setReports(repRes.reports);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const categories = useMemo(() => {
    if (!isGuestOfficer) {
      return [
        { value: 'house_shelter', label: 'House & Shelter Damage' },
        { value: 'crop_agriculture', label: 'Crop & Agriculture Damage' },
        { value: 'livestock_poultry', label: 'Livestock & Poultry Loss' },
        { value: 'missing_person', label: 'Missing People Report' },
        { value: 'legacy_review', label: 'Legacy / Needs Manual Review' },
      ];
    }
    return [
      { value: 'trapped_rescue', label: 'Trapped Person / Rescue' },
      { value: 'road_blocked', label: 'Fallen Tree / Blocked Road' },
      { value: 'electric_hazard', label: 'Fallen Electric Pole' },
      { value: 'fire_hazard', label: 'Fire / Gas Hazard' },
      { value: 'medical_emergency', label: 'Medical Emergency' },
      { value: 'flood_water', label: 'Flood' },
      { value: 'lightning_storm', label: 'Lightning / Storm' },
      { value: 'other_urgent', label: 'Other Emergency' },
    ];
  }, [isGuestOfficer]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = reports.filter((r) => {
      const cat = String(r.emergencyType || r.damageCategory || r.category || '').toLowerCase();
      if (categoryFilter !== 'all') {
        if (!isGuestOfficer) {
          if (categoryFilter === 'house_shelter') {
            if (cat !== 'house_shelter' && cat !== 'building') return false;
          } else if (categoryFilter === 'legacy_review') {
            if (!r.legacyMisclassified) return false;
          } else if (cat !== categoryFilter) {
            return false;
          }
        } else if (cat !== categoryFilter) {
          return false;
        }
      }
      if (priorityFilter !== 'all' && (r.effectivePriority || 'normal') !== priorityFilter) {
        return false;
      }
      if (statusFilter !== 'all') {
        if (statusFilter === 'pending') {
          if (!['submitted', 'received', 'forwarded'].includes(r.status)) return false;
        } else if (r.status !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${r.title} ${r.description || ''} ${r.locationLabel || ''} ${r.district || ''} ${r.village || ''} ${r.referenceId || r.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'priority') {
        const aClosed = ['resolved', 'rejected', 'closed'].includes(a.status) ? 1 : 0;
        const bClosed = ['resolved', 'rejected', 'closed'].includes(b.status) ? 1 : 0;
        if (aClosed !== bClosed) return aClosed - bClosed;
        const pa = PRIORITY_RANK[a.effectivePriority || 'normal'] ?? 3;
        const pb = PRIORITY_RANK[b.effectivePriority || 'normal'] ?? 3;
        if (pa !== pb) return pa - pb;
        // Within each priority, oldest unhandled reports first
        return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
      }
      const ta = new Date(a.submittedAt).getTime();
      const tb = new Date(b.submittedAt).getTime();
      return sortMode === 'oldest' ? ta - tb : tb - ta;
    });
  }, [reports, categoryFilter, priorityFilter, statusFilter, searchQuery, sortMode]);

  const pageLabel = isGuestOfficer ? 'Guest Reports' : 'Personal Reports';

  return (
    <StaffLayout
      pageTitle={pageLabel}
      breadcrumb={pageLabel}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
    >
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              {isGuestOfficer ? 'Guest & Emergency Report Queue' : 'Personal Citizen Case Queue'}
            </h1>
            <p className="text-sm text-slate-600">
              {isGuestOfficer
                ? 'Public hazard & emergency reports submitted via Guest Mode.'
                : 'Personal house, crop, livestock, and missing-person cases from logged-in citizens.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </button>
        </div>

        {/* Filters & Sorting */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100">
          <label className="text-xs font-semibold text-slate-700 space-y-1">
            <span className="inline-flex items-center gap-1">
              <Filter className="h-3 w-3" aria-hidden="true" />
              Category
            </span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700 space-y-1">
            <span>AI Priority</span>
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              <option value="all">All Priorities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="normal">Low / Normal</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700 space-y-1">
            <span>Status</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              <option value="all">All Statuses</option>
              <option value="pending">New / Pending</option>
              <option value="under_review">Under Review</option>
              <option value="info_required">Needs More Info</option>
              <option value="verified">Verified</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-700 space-y-1">
            <span>Sort By</span>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
            >
              <option value="priority">Urgent Priority First</option>
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </label>
        </div>
      </section>

      {loading && <BackendLoadingCard message={`Loading ${pageLabel.toLowerCase()}...`} />}

      {!loading && errorState && (
        <BackendErrorCard
          status={errorState.status}
          error={errorState.error}
          onRetry={() => void loadData()}
        />
      )}

      {!loading && !errorState && (
        <div className="space-y-3">
          {filteredReports.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No matching reports found in this queue.
            </div>
          ) : (
            filteredReports.map((rep) => {
              const sourceLabel = rep.submissionChannel === 'personal' ? 'Login' : 'Guest';
              return (
                <div
                  key={rep.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:border-blue-300 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={rep.effectivePriority} />
                      <span className="text-xs font-mono font-bold text-slate-700">
                        {rep.referenceId || rep.id}
                      </span>
                      <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-bold text-blue-900">
                        {formatBackendCategory(rep.emergencyType || rep.damageCategory || rep.category)}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        Source: {sourceLabel}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-800">
                        {formatBackendStatus(rep.status)}
                      </span>
                      <span className="rounded-full bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[11px] font-semibold text-indigo-900">
                        {rep.aiAssistant?.source === 'gemini' || rep.aiPriority?.source === 'gemini'
                          ? 'AI Suggested'
                          : 'Rule Fallback'}
                      </span>
                      {rep.legacyMisclassified && (
                        <span className="rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[11px] font-bold text-amber-950">
                          Legacy Record — Manual Review
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      {rep.title}
                    </h3>

                    {rep.aiAssistant?.summary && (
                      <p className="text-xs text-slate-600 flex items-start gap-1.5">
                        <Sparkles className="h-3.5 w-3.5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <span className="line-clamp-2">{rep.aiAssistant.summary}</span>
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                        {rep.locationLabel || 'Odisha'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {new Date(rep.submittedAt).toLocaleString('en-IN')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        {rep.assignment?.assignedStaffName || 'Unassigned'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate(`/demo-staff/reports/${encodeURIComponent(rep.id)}`)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 shrink-0"
                  >
                    <span>Open Report</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </StaffLayout>
  );
}
