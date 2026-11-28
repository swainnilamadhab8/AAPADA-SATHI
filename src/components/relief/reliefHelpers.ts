import type { TranslationDictionary } from '../../i18n/types';
import type { ReliefApplicationStatus } from '../../services/reliefService';
import type { StatusTone } from '../ui';

export function getReliefStatusMeta(
  status: ReliefApplicationStatus,
  t: TranslationDictionary
): { label: string; tone: StatusTone } {
  switch (status) {
    case 'draft':
      return { label: t.relief.statusDraft, tone: 'neutral' };
    case 'submitted':
      return { label: t.relief.statusSubmitted, tone: 'info' };
    case 'received':
      return { label: t.relief.statusReceived, tone: 'info' };
    case 'under_review':
      return { label: t.relief.statusUnderReview, tone: 'warning' };
    case 'info_required':
      return { label: t.relief.statusInfoRequired, tone: 'critical' };
    case 'verification_pending':
      return { label: t.relief.statusVerificationPending, tone: 'warning' };
    case 'approved':
      return { label: t.relief.statusApproved, tone: 'success' };
    case 'rejected':
      return { label: t.relief.statusRejected, tone: 'critical' };
    case 'processing':
      return { label: t.relief.statusProcessing, tone: 'info' };
    case 'disbursed':
      return { label: t.relief.statusDisbursed, tone: 'success' };
    case 'closed':
      return { label: t.relief.statusClosed, tone: 'neutral' };
  }
}
