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
        tone: 'neutral',
      };
    case 'closed':
      return {
        label: t.myReports.statusClosed,
        meaning: t.myReports.meaningClosed,
        tone: 'neutral',
      };
  }
}
