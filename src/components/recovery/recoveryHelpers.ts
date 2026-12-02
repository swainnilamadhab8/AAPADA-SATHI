import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CloudLightning,
  Flame,
  HeartPulse,
  Home,
  Landmark,
  LifeBuoy,
  TrafficCone,
  TreePine,
  Waves,
  Zap,
} from 'lucide-react';
import type { Language, TranslationDictionary } from '../../i18n/types';
import type {
  RecoveryCategory,
  RecoveryReport,
  RecoveryStatus,
  VerificationTier,
} from '../../services/recoveryService';
import type { StatusTone } from '../ui';

export function getRecoveryCategoryLabel(
  category: RecoveryCategory,
  t: TranslationDictionary
): string {
  switch (category) {
    case 'tree':
      return t.recovery.catTree;
    case 'electric_pole':
      return t.recovery.catElectricPole;
    case 'road':
      return t.recovery.catRoad;
    case 'building':
      return t.recovery.catBuilding;
    case 'house_shelter':
      return t.citizenDashboard.cardHouseTitle;
    case 'crop_agriculture':
      return t.citizenDashboard.cardCropTitle;
    case 'livestock_poultry':
      return t.citizenDashboard.cardLivestockTitle;
    case 'flooding':
      return t.recovery.catFlooding;
    case 'infrastructure':
      return t.recovery.catInfrastructure;
    case 'shelter':
      return t.recovery.catShelter;
    case 'trapped_rescue':
      return 'Trapped Person / Rescue';
    case 'road_blocked':
      return 'Fallen Tree / Blocked Road';
    case 'electric_hazard':
      return 'Fallen Electric Pole';
    case 'fire_hazard':
      return 'Fire / Gas Hazard';
    case 'medical_emergency':
      return 'Medical Emergency';
    case 'flood_water':
      return 'Flood';
    case 'lightning_storm':
      return 'Lightning / Storm';
    case 'other_urgent':
      return 'Other Emergency';
    case 'other':
      return t.recovery.catOther;
  }
}

export function getRecoveryCategoryIcon(category: RecoveryCategory) {
  switch (category) {
    case 'tree':
      return TreePine;
    case 'electric_pole':
    case 'electric_hazard':
      return Zap;
    case 'road':
    case 'road_blocked':
      return TrafficCone;
    case 'building':
    case 'house_shelter':
      return Home;
    case 'crop_agriculture':
      return TreePine;
    case 'livestock_poultry':
      return AlertCircle;
    case 'flooding':
    case 'flood_water':
      return Waves;
    case 'infrastructure':
      return Landmark;
    case 'shelter':
      return Building2;
    case 'trapped_rescue':
      return LifeBuoy;
    case 'fire_hazard':
      return Flame;
    case 'medical_emergency':
      return HeartPulse;
    case 'lightning_storm':
      return CloudLightning;
    case 'other_urgent':
      return AlertTriangle;
    default:
      return AlertCircle;
  }
}

export function getRecoveryCategoryMarkerClass(category: RecoveryCategory): string {
  switch (category) {
    case 'tree':
    case 'shelter':
      return 'bg-teal-600 text-white border-white';
    case 'electric_pole':
    case 'road':
      return 'bg-amber-600 text-white border-white';
    case 'building':
    case 'house_shelter':
    case 'flooding':
      return 'bg-royal-600 text-white border-white';
    case 'crop_agriculture':
    case 'livestock_poultry':
      return 'bg-teal-600 text-white border-white';
    case 'infrastructure':
    case 'other':
      return 'bg-navy-900 text-white border-white';
    default:
      return 'bg-amber-600 text-white border-white';
  }
}

export function getRecoveryStatusMeta(
  status: RecoveryStatus,
  t: TranslationDictionary
): { label: string; tone: StatusTone } {
  switch (status) {
    case 'submitted':
      return { label: t.recovery.statusSubmitted, tone: 'neutral' };
    case 'under_review':
      return { label: t.recovery.statusUnderReview, tone: 'warning' };
    case 'verified':
      return { label: t.recovery.statusVerified, tone: 'info' };
    case 'forwarded':
      return { label: t.recovery.statusForwarded, tone: 'info' };
    case 'resolved':
      return { label: t.recovery.statusResolved, tone: 'success' };
    case 'unable_to_verify':
      return { label: t.recovery.statusUnableToVerify, tone: 'neutral' };
  }
}

export function getVerificationTierMeta(
  tier: VerificationTier,
  t: TranslationDictionary
): { label: string; tone: StatusTone } {
  switch (tier) {
    case 'citizen_submitted':
      return { label: t.recovery.tierCitizenSubmitted, tone: 'neutral' };
    case 'under_verification':
      return { label: t.recovery.tierUnderVerification, tone: 'warning' };
    case 'platform_verified':
      return { label: t.recovery.tierPlatformVerified, tone: 'info' };
    case 'forwarded_authority':
      return { label: t.recovery.tierForwardedAuthority, tone: 'info' };
    case 'resolved_confirmed':
      return { label: t.recovery.tierResolvedConfirmed, tone: 'success' };
  }
}

export function resolveRecoveryReportText(report: RecoveryReport, language: Language) {
  if (language === 'or') {
    return {
      title: report.odiaTitle?.trim() || report.title,
      shortDescription: report.odiaDescription?.trim() || report.shortDescription,
    };
  }
  return {
    title: report.title,
    shortDescription: report.shortDescription,
  };
}
