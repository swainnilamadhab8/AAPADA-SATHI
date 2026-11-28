import { AlertTriangle, CheckCircle2, HelpCircle, XCircle } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import type { ShelterStatus } from '../../services/sheltersService';
import { getShelterStatusLabel } from './shelterHelpers';

const statusConfig: Record<ShelterStatus, { badge: string; icon: typeof CheckCircle2 }> = {
  available: {
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
    icon: CheckCircle2,
  },
  limited: {
    badge: 'bg-amber-50 text-amber-800 border-amber-300',
    icon: AlertTriangle,
  },
  full: {
    badge: 'bg-red-50 text-red-700 border-red-200',
    icon: XCircle,
  },
  unknown: {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: HelpCircle,
  },
};

export function ShelterStatusBadge({ status }: { status: ShelterStatus }) {
  const { t } = useLanguage();
  const cfg = statusConfig[status];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border leading-none ${cfg.badge}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{getShelterStatusLabel(status, t)}</span>
    </span>
  );
}
