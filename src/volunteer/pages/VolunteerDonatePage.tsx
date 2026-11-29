import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, HeartHandshake, Info } from 'lucide-react';
import { Card, ErrorState, ListenButton, LoadingState } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { VolunteerLayout } from '../layouts/VolunteerLayout';
import {
  fetchCmReliefFundInfo,
  type CmReliefFundInfo,
} from '../services/volunteerPortalService';

export function VolunteerDonatePage() {
  const { language } = useLanguage();
  const isOr = language === 'or';

  const [info, setInfo] = useState<CmReliefFundInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await fetchCmReliefFundInfo();
      setInfo(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const copyValue = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <VolunteerLayout title={isOr ? 'CM ରିଲିଫ୍ ପାଣ୍ଠି' : 'Support Odisha — CM Relief Fund'}>
      {loading ? (
        <LoadingState />
      ) : error || !info ? (
        <ErrorState onRetry={() => void load()} />
      ) : (
        <div className="max-w-3xl mx-auto space-y-5">
          <Card className="p-6 space-y-4 border-teal-200">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-2xl bg-teal-700 text-white flex items-center justify-center shrink-0">
                  <HeartHandshake className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-navy-900">
                    {isOr ? info.titleOr : info.title}
                  </h2>
                  <p className="text-xs font-semibold text-teal-800">
                    {isOr ? 'ଓଡ଼ିଶାକୁ ସହାୟତା — ସରକାରୀ ରିଲିଫ୍ ପାଣ୍ଠି ସୂଚନା' : 'Support Odisha — Official Disaster Relief Information'}
                  </p>
                </div>
              </div>
              <ListenButton
                highlightOnPlay
                text={
                  isOr
                    ? `${info.titleOr}। ${info.purposeOr} ଦୟାକରି କେବଳ ସରକାରୀ ପୋର୍ଟାଲ୍ ${info.portalUrl} ମାଧ୍ୟମରେ ଦାନ କରନ୍ତୁ।`
                    : `${info.title}. ${info.purpose} Please contribute only through the official Government of Odisha portal at ${info.portalUrl}.`
                }
              />
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {isOr ? info.purposeOr : info.purpose}
            </p>

            <div className="rounded-xl border border-royal-200 bg-royal-50 p-4 space-y-2">
              <p className="text-xs font-bold text-navy-900 uppercase tracking-wider">
                {isOr ? 'ସରକାରୀ ଅନଲାଇନ୍ ପୋର୍ଟାଲ୍' : 'Official Government Donation Portal'}
              </p>
              <a
                href={info.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-royal-700 hover:bg-royal-800 text-white text-sm font-bold"
              >
                <span>{info.portalUrl}</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="text-base font-bold text-navy-900">
              {isOr ? 'ସରକାରୀ ବ୍ୟାଙ୍କ ବିବରଣୀ' : 'Official Bank Account Details'}
            </h3>

            {info.bankConfigured &&
            info.accountName &&
            info.bankName &&
            info.accountNumber &&
            info.ifscCode ? (
              <div className="space-y-2.5">
                {[
                  { key: 'accountName', label: isOr ? 'ଖାତା ନାମ' : 'Account Name', val: info.accountName },
                  { key: 'bankName', label: isOr ? 'ବ୍ୟାଙ୍କ ନାମ' : 'Bank Name', val: info.bankName },
                  { key: 'accountNumber', label: isOr ? 'ଖାତା ନମ୍ବର' : 'Account Number', val: info.accountNumber },
                  { key: 'ifscCode', label: isOr ? 'IFSC କୋଡ୍' : 'IFSC Code', val: info.ifscCode },
                  ...(info.upiId ? [{ key: 'upi', label: 'UPI ID', val: info.upiId }] : []),
                ].map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                  >
                    <div>
                      <p className="text-xs text-slate-500 font-semibold">{row.label}</p>
                      <p className="text-sm font-bold text-navy-900 font-mono">{row.val}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyValue(row.key, row.val)}
                      className="inline-flex items-center gap-1 min-h-9 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedField === row.key ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                          <span>{isOr ? 'କପି ହେଲା' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isOr ? 'କପି' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2 text-xs text-amber-950">
                <p className="font-bold flex items-center gap-1.5">
                  <Info className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>
                    {isOr
                      ? 'ସରକାରୀ ବ୍ୟାଙ୍କ ବିବରଣୀ ଏହି ପରିବେଶରେ ସେଟ୍ ହୋଇନାହିଁ'
                      : 'Official bank transfer fields are not configured in this environment'}
                  </span>
                </p>
                <p>
                  {isOr
                    ? 'ସୁରକ୍ଷା ଓ ସଠିକତା ପାଇଁ, ଦୟାକରି କେବଳ ସରକାରୀ CMRF ପୋର୍ଟାଲ୍ (https://cmrfodisha.gov.in) ରୁ ବ୍ୟାଙ୍କ ବିବରଣୀ ଯାଞ୍ଚ କରି ଦାନ କରନ୍ତୁ। ଆଡମିନିଷ୍ଟ୍ରେଟର୍‌ମାନେ CM_RELIEF_ACCOUNT_NAME, CM_RELIEF_BANK_NAME, CM_RELIEF_ACCOUNT_NUMBER ଏବଂ CM_RELIEF_IFSC ପରିବେଶ ଭେରିଏବଲ୍‌ରେ ଯାଞ୍ଚିତ ବିବରଣୀ ସେଟ୍ କରିପାରିବେ।'
                    : 'To avoid unverified banking data, direct account/IFSC/QR details are only shown when configured from verified government sources via CM_RELIEF_* environment variables. Please use the official portal link above to contribute directly.'}
                </p>
              </div>
            )}
          </Card>
        </div>
      )}
    </VolunteerLayout>
  );
}
