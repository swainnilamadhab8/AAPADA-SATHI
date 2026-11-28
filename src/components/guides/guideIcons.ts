import {
  BriefcaseMedical,
  Building2,
  ClipboardCheck,
  Droplets,
  HeartHandshake,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Waves,
  Wind,
} from 'lucide-react';
import type { GuideCategoryId } from '../../data/safetyGuidesData';

export function getGuideVisual(id: GuideCategoryId) {
  switch (id) {
    case 'cyclone':
      return { icon: Wind, badge: 'bg-royal-50 text-royal-600' };
    case 'flood':
      return { icon: Waves, badge: 'bg-teal-50 text-teal-600' };
    case 'before':
      return { icon: ClipboardCheck, badge: 'bg-royal-50 text-royal-600' };
    case 'during':
      return { icon: ShieldAlert, badge: 'bg-amber-50 text-amber-700' };
    case 'after':
      return { icon: ShieldCheck, badge: 'bg-teal-50 text-teal-700' };
    case 'evacuation':
      return { icon: Building2, badge: 'bg-navy-900 text-white' };
    case 'family':
      return { icon: HeartHandshake, badge: 'bg-royal-50 text-royal-600' };
    case 'supplies':
      return { icon: BriefcaseMedical, badge: 'bg-red-50 text-red-600' };
    case 'hygiene':
      return { icon: Droplets, badge: 'bg-teal-50 text-teal-600' };
    case 'recovery':
      return { icon: Sparkles, badge: 'bg-royal-50 text-royal-600' };
  }
}
