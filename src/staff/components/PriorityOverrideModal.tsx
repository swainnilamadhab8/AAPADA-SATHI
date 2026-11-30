import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { BackendStaffReportSummary } from '../services/staffBackendService';
import { overrideStaffReportPriority } from '../services/staffBackendService';
import type { StaffPriorityLevel } from '../types/staff';
import { PRIORITY_META } from './PriorityBadge';

export function PriorityOverrideModal({
  report,
  onClose,
  onSaved,
}: {
  report: Pick<BackendStaffReportSummary, 'id' | 'referenceId' | 'title' | 'effectivePriority' | 'aiPriority'>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [priority, setPriority] = useState<StaffPriorityLevel>(
    report.effectivePriority || 'normal'
  );
  const [reason, setReason] = useState('');
  const [escalateToBoth, setEscalateToBoth] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please enter a short reason for changing the AI priority.');
      return;
    }
    setSaving(true);
    setError(null);
    const res = await overrideStaffReportPriority(report.id, {
      priority,
      reason: reason.trim(),
      escalateToBoth: priority === 'critical' ? escalateToBoth : false,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onSaved();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="priority-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id="priority-modal-title" className="text-base font-bold text-slate-900">
              Change Report Priority
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {report.referenceId || report.id} — {report.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {report.aiPriority && (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">
              AI recommended {report.aiPriority.level.toUpperCase()}:{' '}
            </span>
            {report.aiPriority.explanation}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(['critical', 'high', 'medium', 'normal'] as StaffPriorityLevel[]).map((lvl) => {
              const meta = PRIORITY_META[lvl];
              const selected = priority === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setPriority(lvl)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-all ${
                    selected
                      ? 'border-blue-600 ring-2 ring-blue-200 bg-blue-50/40'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5">{meta.subtitle}</p>
                </button>
              );
            })}
          </div>

          {priority === 'critical' && (
            <label className="flex items-center gap-2 text-xs text-slate-700 bg-red-50 border border-red-200 rounded-xl p-3">
              <input
                type="checkbox"
                checked={escalateToBoth}
                onChange={(e) => setEscalateToBoth(e.target.checked)}
                className="rounded border-red-300"
              />
              <span>Escalate to both Guest & Personal Case desks</span>
            </label>
          )}

          <div>
            <label htmlFor="priority-override-reason" className="block text-xs font-bold text-slate-800 mb-1">
              Reason for priority change (required)
            </label>
            <textarea
              id="priority-override-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why you are changing the AI priority..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              required
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Priority'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
