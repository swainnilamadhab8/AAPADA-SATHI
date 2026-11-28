import { Calendar, ChevronRight, FileText } from 'lucide-react';
import { StatusBadge, type StatusTone } from './StatusBadge';

export interface CitizenReportItem {
  id: string;
  category: string;
  dateText: string;
  statusLabel: string;
  statusTone?: StatusTone;
}

export interface ReportCardProps {
  report: CitizenReportItem;
  onSelect?: (report: CitizenReportItem) => void;
}

export function ReportCard({ report, onSelect }: ReportCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(report)}
      className="w-full text-left bg-white rounded-2xl border border-slate-200 shadow-card p-4 min-h-14 flex items-center gap-3.5 hover:border-royal-600 transition-colors"
    >
      <div className="h-11 w-11 rounded-xl bg-royal-50 text-royal-600 flex items-center justify-center shrink-0">
        <FileText className="h-5 w-5" aria-hidden="true" />
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-base font-semibold text-slate-900 truncate">{report.category}</p>
          <StatusBadge label={report.statusLabel} tone={report.statusTone ?? 'neutral'} />
        </div>
        <p className="text-xs text-slate-600 flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span>{report.dateText}</span>
        </p>
      </div>

      <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
    </button>
  );
}
