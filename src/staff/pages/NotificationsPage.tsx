import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, RefreshCw, Send, Volume2 } from 'lucide-react';
import { isTtsSupported, speakText } from '../../services/ttsService';
import { BackendErrorCard, BackendLoadingCard } from '../components/BackendStateView';
import { StaffLayout } from '../layouts/StaffLayout';
import {
  fetchStaffNotifications,
  publishLocalHazardNotification,
  type StaffNotificationRecord,
} from '../services/staffBackendService';

export function NotificationsPage() {
  const [items, setItems] = useState<StaffNotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{ status: number; error: string } | null>(null);

  const [area, setArea] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [messageEn, setMessageEn] = useState('');
  const [titleOr, setTitleOr] = useState('');
  const [messageOr, setMessageOr] = useState('');
  const [confirmedByHuman, setConfirmedByHuman] = useState(false);

  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);
    const res = await fetchStaffNotifications();
    setLoading(false);
    if (!res.ok) {
      setErrorState({ status: res.status, error: res.error });
      return;
    }
    setItems(res.notifications);
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (publishing) return;
    setPublishResult(null);

    if (!confirmedByHuman) {
      setPublishResult({
        type: 'err',
        text: 'Please confirm human review before recording a local hazard notification.',
      });
      return;
    }
    if (!area.trim() || !titleEn.trim() || !messageEn.trim()) {
      setPublishResult({
        type: 'err',
        text: 'Geographic area, English title, and English message are required.',
      });
      return;
    }

    setPublishing(true);
    const res = await publishLocalHazardNotification({
      area: area.trim(),
      titleEn: titleEn.trim(),
      titleOr: titleOr.trim() || undefined,
      messageEn: messageEn.trim(),
      messageOr: messageOr.trim() || undefined,
      confirmedByHuman,
    });
    setPublishing(false);

    if (!res.ok) {
      setPublishResult({ type: 'err', text: res.error });
      return;
    }

    setPublishResult({
      type: 'ok',
      text: 'Local hazard notification recorded with audit trail (Preview/Draft workflow).',
    });
    setArea('');
    setTitleEn('');
    setMessageEn('');
    setTitleOr('');
    setMessageOr('');
    setConfirmedByHuman(false);
    await loadData();
  };

  return (
    <StaffLayout pageTitle="Notifications" breadcrumb="Notifications">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-blue-700" aria-hidden="true" />
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Hazard Notifications &amp; Status Alerts
            </h1>
          </div>
          <p className="text-sm text-slate-600">
            Submission acknowledgements, citizen status updates, and staff-reviewed local hazard
            notification drafts (English &amp; Odia).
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
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Draft & Publish Local Hazard Notification */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 h-fit">
          <div className="space-y-1">
            <h2 className="text-base font-extrabold text-slate-900">
              Draft Local Hazard Notification
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              No official government CAP/SMS gateway is connected. Confirmed alerts are recorded as
              audited local hazard notification previews—never claiming official warning delivery.
            </p>
          </div>

          <form onSubmit={(e) => void handlePublish(e)} className="space-y-3">
            <label className="block text-xs font-bold text-slate-700 space-y-1">
              <span>Geographic Area *</span>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="e.g. Pipili – Puri Road, Puri District"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>

            <label className="block text-xs font-bold text-slate-700 space-y-1">
              <span>English Title *</span>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Road Blocked Near Pipili Bridge"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>

            <label className="block text-xs font-bold text-slate-700 space-y-1">
              <span>English Message *</span>
              <textarea
                rows={3}
                value={messageEn}
                onChange={(e) => setMessageEn(e.target.value)}
                placeholder="Advise citizens to avoid the flooded/blocked stretch and follow local authorities."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>

            <label className="block text-xs font-bold text-slate-700 space-y-1">
              <span>Odia Title (Optional)</span>
              <input
                type="text"
                value={titleOr}
                onChange={(e) => setTitleOr(e.target.value)}
                placeholder="ପିପିଲି ବ୍ରିଜ୍ ନିକଟରେ ରାସ୍ତା ଅବରୋଧ"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>

            <label className="block text-xs font-bold text-slate-700 space-y-1">
              <span>Odia Message (Optional)</span>
              <textarea
                rows={2}
                value={messageOr}
                onChange={(e) => setMessageOr(e.target.value)}
                placeholder="ଦୟାକରି ଏହି ରାସ୍ତା ବ୍ୟବହାର କରନ୍ତୁ ନାହିଁ ଏବଂ ସୁରକ୍ଷିତ ବିକଳ୍ପ ରାସ୍ତା ବାଛନ୍ତୁ।"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </label>

            <label className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedByHuman}
                onChange={(e) => setConfirmedByHuman(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                I have reviewed the area and bilingual message and confirm recording this local
                hazard notification preview.
              </span>
            </label>

            {publishResult && (
              <p
                role="alert"
                className={`rounded-xl px-3 py-2 text-xs font-semibold border ${
                  publishResult.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {publishResult.text}
              </p>
            )}

            <button
              type="submit"
              disabled={publishing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {publishing ? 'Recording...' : 'Confirm & Record Local Alert'}
            </button>
          </form>
        </section>

        {/* Notification Audit Feed */}
        <section className="lg:col-span-7 space-y-3">
          {loading && <BackendLoadingCard message="Loading notification log..." />}

          {!loading && errorState && (
            <BackendErrorCard
              status={errorState.status}
              error={errorState.error}
              onRetry={() => void loadData()}
            />
          )}

          {!loading && !errorState && items.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No notifications recorded yet. Submit a report or draft a local hazard alert to see
              audited notifications here.
            </div>
          )}

          {!loading &&
            !errorState &&
            items.map((n) => (
              <article
                key={n.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      n.kind === 'local_hazard_alert'
                        ? 'bg-red-100 text-red-900'
                        : n.kind === 'status_update'
                          ? 'bg-blue-100 text-blue-900'
                          : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {n.kind === 'local_hazard_alert'
                      ? 'Local Hazard Alert (Preview)'
                      : n.kind === 'status_update'
                        ? 'Citizen Status Notification'
                        : 'Submission Acknowledgement'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {new Date(n.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900">{n.titleEn}</h3>
                <p className="text-xs text-slate-700">{n.messageEn}</p>
                {(n.titleOr || n.messageOr) && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs text-slate-700 space-y-0.5">
                    {n.titleOr && <p className="font-bold">{n.titleOr}</p>}
                    {n.messageOr && <p>{n.messageOr}</p>}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                  <span>
                    Area: <strong className="text-slate-700">{n.area}</strong>
                    {n.approvedBy && (
                      <>
                        {' '}
                        • Approved by: <strong className="text-slate-700">{n.approvedBy}</strong>
                      </>
                    )}
                  </span>

                  {isTtsSupported() && (
                    <button
                      type="button"
                      onClick={() => speakText(`${n.titleEn}. ${n.messageEn}`, 'en')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                      Listen
                    </button>
                  )}
                </div>

                {n.gatewayNote && (
                  <p className="text-[11px] text-amber-800 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{n.gatewayNote}</span>
                  </p>
                )}
              </article>
            ))}
        </section>
      </div>
    </StaffLayout>
  );
}
