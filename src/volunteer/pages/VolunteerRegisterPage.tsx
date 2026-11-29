import React, { useState } from 'react';
import { AlertCircle, UserPlus } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Button, Card, ListenButton, SelectField, TextInput } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { useVolunteerAuth } from '../auth/VolunteerAuthContext';
import { VolunteerLayout } from '../layouts/VolunteerLayout';

export function VolunteerRegisterPage() {
  const { isAuthenticated, loading: authLoading, register } = useVolunteerAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const isOr = language === 'or';

  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [district, setDistrict] = useState('');
  const [block, setBlock] = useState('');
  const [area, setArea] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [availability, setAvailability] = useState('flexible');
  const [emergencyContact, setEmergencyContact] = useState('');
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

    const cleanMobile = mobile.replace(/\D/g, '');
    if (!fullName.trim() || cleanMobile.length !== 10 || !district.trim() || !block.trim() || !area.trim()) {
      setError(
        isOr
          ? 'ଦୟାକରି ନାମ, 10-ଅଙ୍କ ମୋବାଇଲ୍, ଜିଲ୍ଲା, ବ୍ଲକ୍ ଏବଂ ଗ୍ରାମ/ଅଞ୍ଚଳ ପୂରଣ କରନ୍ତୁ।'
          : 'Please complete full name, 10-digit mobile, district, block, and village/area.'
      );
      return;
    }
    if (password.length < 6) {
      setError(isOr ? 'ପାସୱାର୍ଡ କମ୍‌ରେ 6 ଅକ୍ଷର ହେବା ଉଚିତ।' : 'Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    const res = await register({
      fullName: fullName.trim(),
      mobile: cleanMobile,
      email: email.trim() || undefined,
      district: district.trim(),
      block: block.trim(),
      area: area.trim(),
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      availability,
      emergencyContact: emergencyContact.trim() || undefined,
      password,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigate('/volunteer/dashboard', { replace: true });
  };

  return (
    <VolunteerLayout title={isOr ? 'ପଞ୍ଜୀକରଣ' : 'Register'}>
      <div className="max-w-xl mx-auto">
        <Card className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-navy-900">
                {isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ପଞ୍ଜୀକରଣ' : 'Volunteer Registration'}
              </h2>
              <p className="text-sm text-slate-600">
                {isOr
                  ? 'ବିପର୍ଯ୍ୟୟ ରିଲିଫ୍ କାର୍ଯ୍ୟରେ ସହଯୋଗ କରିବା ପାଇଁ ଆପଣଙ୍କ ତଥ୍ୟ ଦିଅନ୍ତୁ। ନାମ, ଜିଲ୍ଲା ଓ ଦକ୍ଷତା ପାଇଁ ଆପଣ ମାଇକ୍ ବ୍ୟବହାର କରିପାରିବେ।'
                  : 'Create an independent volunteer account. You can use voice input for name, location, and skills.'}
              </p>
            </div>
            <ListenButton
              compact
              text={
                isOr
                  ? 'ସ୍ୱେଚ୍ଛାସେବୀ ପଞ୍ଜୀକରଣ ଫର୍ମ: ଆପଣଙ୍କ ନାମ, ମୋବାଇଲ୍ ନମ୍ବର, ଜିଲ୍ଲା, ବ୍ଲକ୍, ଗ୍ରାମ ଏବଂ ଦକ୍ଷତା ପୂରଣ କରନ୍ତୁ।'
                  : 'Volunteer registration form: enter your full name, mobile number, district, block, village or area, skills, and availability.'
              }
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <TextInput
              label={isOr ? 'ସମ୍ପୂର୍ଣ୍ଣ ନାମ' : 'Full Name'}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              onVoiceChange={setFullName}
              enableVoice
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextInput
                label={isOr ? 'ମୋବାଇଲ୍ ନମ୍ବର' : 'Mobile Number'}
                type="tel"
                inputMode="numeric"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit mobile"
                required
                enableVoice={false}
              />
              <TextInput
                label={isOr ? 'ଇମେଲ୍ (ଇଚ୍ଛାଧୀନ)' : 'Email (Optional)'}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                enableVoice={false}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <TextInput
                label={isOr ? 'ଜିଲ୍ଲା' : 'District'}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                onVoiceChange={setDistrict}
                enableVoice
                required
              />
              <TextInput
                label={isOr ? 'ବ୍ଲକ୍' : 'Block'}
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                onVoiceChange={setBlock}
                enableVoice
                required
              />
              <TextInput
                label={isOr ? 'ଗ୍ରାମ / ଅଞ୍ଚଳ' : 'Village / Area'}
                value={area}
                onChange={(e) => setArea(e.target.value)}
                onVoiceChange={setArea}
                enableVoice
                required
              />
            </div>

            <TextInput
              label={isOr ? 'ଦକ୍ଷତା (କମା ଦେଇ ଲେଖନ୍ତୁ)' : 'Skills (comma separated)'}
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              onVoiceChange={setSkillsText}
              placeholder={
                isOr
                  ? 'ଯଥା: ପ୍ରାଥମିକ ଚିକିତ୍ସା, ଖାଦ୍ୟ ବଣ୍ଟନ, ସନ୍ତରଣ'
                  : 'e.g. First aid, food distribution, local coordination'
              }
              enableVoice
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SelectField
                label={isOr ? 'ଉପଲବ୍ଧତା' : 'Availability'}
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
                options={[
                  { value: 'flexible', label: isOr ? 'ଯେକୌଣସି ସମୟ (Flexible)' : 'Flexible / Emergency Call' },
                  { value: 'weekdays', label: isOr ? 'ସପ୍ତାହର ଦିନ (Weekdays)' : 'Weekdays' },
                  { value: 'weekends', label: isOr ? 'ସପ୍ତାହାନ୍ତ (Weekends)' : 'Weekends' },
                ]}
              />
              <TextInput
                label={isOr ? 'ଜରୁରୀକାଳୀନ ଯୋଗାଯୋଗ ନମ୍ବର' : 'Emergency Contact'}
                type="tel"
                inputMode="numeric"
                value={emergencyContact}
                onChange={(e) => setEmergencyContact(e.target.value)}
                placeholder="Family / emergency phone"
                enableVoice={false}
              />
            </div>

            <TextInput
              label={isOr ? 'ପାସୱାର୍ଡ (କମ୍‌ରେ 6 ଅକ୍ଷର)' : 'Password (min 6 characters)'}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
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
              leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            >
              {isOr ? 'ପଞ୍ଜୀକରଣ ସମ୍ପୂର୍ଣ୍ଣ କରନ୍ତୁ' : 'Complete Volunteer Registration'}
            </Button>
          </form>
        </Card>
      </div>
    </VolunteerLayout>
  );
}
