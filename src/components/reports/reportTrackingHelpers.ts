import {
  FileWarning,
  HandCoins,
  Landmark,
  UserSearch,
} from 'lucide-react';
import type { TranslationDictionary } from '../../i18n/types';
import type {
  CitizenReportCategory,
  CitizenReportStatus,
} from '../../services/myReportsService';
import type { StatusTone } from '../ui';

export function getCitizenCategoryMeta(
  category: CitizenReportCategory,
  t: TranslationDictionary
) {
  switch (category) {
    case 'emergency':
      return { label: t.myReports.catEmergency, icon: FileWarning };
    case 'damage':
      return { label: t.myReports.catDamage, icon: FileWarning };
    case 'missing_person':
      return { label: t.myReports.catMissingPerson, icon: UserSearch };
    case 'community':
      return { label: t.myReports.catCommunity, icon: Landmark };
    case 'relief':
      return { label: t.myReports.catRelief, icon: HandCoins };
    default:
      return { label: t.myReports.catDamage, icon: FileWarning };
  }
}

export function getCitizenStatusMeta(
  status: CitizenReportStatus,
  t: TranslationDictionary
): { label: string; meaning: string; tone: StatusTone } {
  switch (status) {
    case 'submitted':
      return {
        label: t.myReports.statusSubmitted,
        meaning: t.myReports.meaningSubmitted,
        tone: 'neutral',
      };
    case 'received':
      return {
        label: t.myReports.statusReceived,
        meaning: t.myReports.meaningReceived,
        tone: 'info',
      };
    case 'under_review':
      return {
        label: t.myReports.statusUnderReview,
        meaning: t.myReports.meaningUnderReview,
        tone: 'warning',
      };
    case 'info_required':
      return {
        label: t.myReports.statusInfoRequired,
        meaning: t.myReports.meaningInfoRequired,
        tone: 'critical',
      };
    case 'verified':
      return {
        label: t.myReports.statusVerified,
        meaning: t.myReports.meaningVerified,
        tone: 'info',
      };
    case 'forwarded':
      return {
        label: t.myReports.statusForwarded,
        meaning: t.myReports.meaningForwarded,
        tone: 'info',
      };
    case 'in_progress':
      return {
        label: t.myReports.statusInProgress,
        meaning: t.myReports.meaningInProgress,
        tone: 'warning',
      };
    case 'resolved':
      return {
        label: t.myReports.statusResolved,
        meaning: t.myReports.meaningResolved,
        tone: 'success',
      };
    case 'unable_to_verify':
      return {
        label: t.myReports.statusUnableToVerify,
        meaning: t.myReports.meaningUnableToVerify,
        tone: 'critical',
      };
    case 'closed':
      return {
        label: t.myReports.statusClosed,
        meaning: t.myReports.meaningClosed,
        tone: 'neutral',
      };
    case 'rejected':
      return {
        label: t.myReports.statusUnableToVerify,
        meaning: t.myReports.meaningUnableToVerify,
        tone: 'critical',
      };
    case 'field_verification_required':
    case 'action_taken':
      return {
        label: t.myReports.statusInProgress,
        meaning: t.myReports.meaningInProgress,
        tone: 'warning',
      };
    case 'referred_to_authority':
      return {
        label: t.myReports.statusForwarded,
        meaning: t.myReports.meaningForwarded,
        tone: 'info',
      };
    default:
      return {
        label: String(status || 'Submitted').replace(/_/g, ' '),
        meaning: t.myReports.meaningUnderReview,
        tone: 'neutral',
      };
  }
}

export function getCitizenReportProgress(status: CitizenReportStatus): {
  percent: number;
  toneClass: string;
} {
  switch (status) {
    case 'submitted':
    case 'received':
      return { percent: 25, toneClass: 'bg-royal-600' };
    case 'under_review':
      return { percent: 45, toneClass: 'bg-amber-500' };
    case 'info_required':
      return { percent: 50, toneClass: 'bg-red-500' };
    case 'verified':
    case 'forwarded':
      return { percent: 70, toneClass: 'bg-royal-600' };
    case 'in_progress':
      return { percent: 85, toneClass: 'bg-royal-600' };
    case 'resolved':
    case 'closed':
      return { percent: 100, toneClass: 'bg-teal-600' };
    case 'unable_to_verify':
    case 'rejected':
      return { percent: 100, toneClass: 'bg-red-600' };
    case 'field_verification_required':
    case 'action_taken':
      return { percent: 75, toneClass: 'bg-amber-500' };
    case 'referred_to_authority':
      return { percent: 70, toneClass: 'bg-royal-600' };
    default:
      return { percent: 35, toneClass: 'bg-royal-600' };
  }
}
