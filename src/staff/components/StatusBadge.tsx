import type { StaffStatusTone } from '../types/staff';

export interface StatusBadgeProps {
  label: string;
  tone?: StaffStatusTone;
}

const TONE_CLASS: Record<StaffStatusTone, string> = {
  urgent: 'staff-badge-urgent',
  priority: 'staff-badge-priority',
  pending: 'staff-badge-pending',
  verified: 'staff-badge-verified',
  resolved: 'staff-badge-resolved',
  neutral: 'staff-badge-neutral',
};

export function StatusBadge({ label, tone = 'neutral' }: StatusBadgeProps) {
  return <span className={`staff-badge ${TONE_CLASS[tone]}`}>{label}</span>;
}
