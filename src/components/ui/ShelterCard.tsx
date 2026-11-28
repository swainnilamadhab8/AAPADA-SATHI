import { Building2, ChevronRight, MapPin, Users } from 'lucide-react';
import { StatusBadge } from './StatusBadge';

export interface ShelterItem {
  id: string;
  name: string;
  location: string;
  distanceText?: string;
  capacityText?: string;
  statusLabel?: string;
  statusTone?: 'success' | 'warning' | 'critical' | 'neutral';
}

export interface ShelterCardProps {
  shelter: ShelterItem;
  onSelect?: (shelter: ShelterItem) => void;
}

export function ShelterCard({ shelter, onSelect }: ShelterCardProps) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(shelter)}
      className="w-full text-left bg-white rounded-2xl border border-slate-200 shadow-card p-4 min-h-14 flex items-center gap-3.5 hover:border-teal-600 transition-colors"
    >
      <div className="h-12 w-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
        <Building2 className="h-6 w-6" aria-hidden="true" />
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-base font-bold text-navy-900 truncate">{shelter.name}</p>
          {shelter.statusLabel && (
            <StatusBadge label={shelter.statusLabel} tone={shelter.statusTone ?? 'neutral'} />
          )}
        </div>

        <p className="text-sm text-slate-600 flex items-center gap-1.5 truncate">
          <MapPin className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{shelter.location}</span>
        </p>

        {(shelter.distanceText || shelter.capacityText) && (
          <div className="flex items-center gap-3 text-xs font-medium text-slate-600 pt-0.5">
            {shelter.distanceText && <span>{shelter.distanceText}</span>}
            {shelter.capacityText && (
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                {shelter.capacityText}
              </span>
            )}
          </div>
        )}
      </div>

      <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
    </button>
  );
}
