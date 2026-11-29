import React, { useState } from 'react';
import { AlertCircle, LogIn, UserPlus } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button, Card, ListenButton, TextInput } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { useVolunteerAuth } from '../auth/VolunteerAuthContext';
import { VolunteerLayout } from '../layouts/VolunteerLayout';

export function VolunteerLoginPage() {
  const { isAuthenticated, loading: authLoading, login } = useVolunteerAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const isOr = language === 'or';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/volunteer/dashboard" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    if (!identifier.trim() || !password) {
      setError(
        isOr
          ? 'ଦୟାକରି ମୋବାଇଲ୍ ନମ୍ବର କିମ୍ବା ଇମେଲ୍ ଏବଂ ପାସୱାର୍ଡ ଦିଅନ୍ତୁ।'
          : 'Please enter your mobile number/email and password.'
      );
      return;
    }
    setSubmitting(true);
    const res = await login(identifier.trim(), password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigate('/volunteer/dashboard', { replace: true });
  };

  return (
    <VolunteerLayout title={isOr ? 'ଲଗ୍ ଇନ୍' : 'Sign In'}>
      <div className="max-w-md mx-auto">
        <Card className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-navy-900">
                {isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ଲଗ୍ ଇନ୍' : 'Volunteer Sign In'}
              </h2>
              <p className="text-sm text-slate-600">
                {isOr
                  ? 'ସ୍ୱେଚ୍ଛାସେବୀ ଡ୍ୟାଶବୋର୍ଡ ଖୋଲିବା ପାଇଁ ଆପଣଙ୍କ ସ୍ୱେଚ୍ଛାସେବୀ ଖାତାରେ ଲଗ୍ ଇନ୍ କରନ୍ତୁ।'
                  : 'Sign in with your dedicated volunteer account.'}
              </p>
            </div>
            <ListenButton
              compact
              text={
                isOr
                  ? 'ସ୍ୱେଚ୍ଛାସେବୀ ଲଗ୍ ଇନ୍ ପୃଷ୍ଠା: ଆପଣଙ୍କ ମୋବାଇଲ୍ ନମ୍ବର କିମ୍ବା ଇମେଲ୍ ଏବଂ ପାସୱାର୍ଡ ଦେଇ ସାଇନ୍ ଇନ୍ କରନ୍ତୁ।'
                  : 'Volunteer sign in page: enter your registered mobile number or email and password.'
              }
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <TextInput
              label={isOr ? 'ମୋବାଇଲ୍ ନମ୍ବର କିମ୍ବା ଇମେଲ୍' : 'Mobile Number or Email'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={isOr ? '10 ଅଙ୍କ ମୋବାଇଲ୍ କିମ୍ବା ଇମେଲ୍' : '10-digit mobile or email'}
              required
              enableVoice={false}
            />

            <TextInput
              label={isOr ? 'ପାସୱାର୍ଡ' : 'Password'}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              required
              enableVoice={false}
            />

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-800 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={submitting}
              leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
            >
              {isOr ? 'ଲଗ୍ ଇନ୍ କରନ୍ତୁ' : 'Sign In'}
            </Button>
          </form>

          <div className="pt-2 border-t border-slate-200 text-center space-y-2">
            <p className="text-xs text-slate-600">
              {isOr ? 'ନୂଆ ସ୍ୱେଚ୍ଛାସେବୀ?' : 'New volunteer?'}
            </p>
            <Button
              variant="outline"
              fullWidth
              leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => navigate('/volunteer/register')}
            >
              {isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ପଞ୍ଜୀକରଣ କରନ୍ତୁ' : 'Create Volunteer Account'}
            </Button>
          </div>
        </Card>
      </div>
    </VolunteerLayout>
  );
}
