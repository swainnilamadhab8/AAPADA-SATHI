import React, { useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import { Button, Card, SelectField, TextInput } from '../../components/ui';
import { useLanguage } from '../../i18n/LanguageContext';
import { useVolunteerAuth } from '../auth/VolunteerAuthContext';
import { VolunteerLayout } from '../layouts/VolunteerLayout';
import { updateVolunteerProfileApi } from '../services/volunteerPortalService';

export function VolunteerProfilePage() {
  const { volunteer, setVolunteer } = useVolunteerAuth();
  const { language } = useLanguage();
  const isOr = language === 'or';

  const [fullName, setFullName] = useState(volunteer?.fullName || '');
  const [email, setEmail] = useState(volunteer?.email || '');
  const [district, setDistrict] = useState(volunteer?.district || '');
  const [block, setBlock] = useState(volunteer?.block || '');
  const [area, setArea] = useState(volunteer?.area || '');
  const [skillsText, setSkillsText] = useState((volunteer?.skills || []).join(', '));
  const [availability, setAvailability] = useState(volunteer?.availability || 'flexible');
  const [emergencyContact, setEmergencyContact] = useState(volunteer?.emergencyContact || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await updateVolunteerProfileApi({
      fullName: fullName.trim(),
      email: email.trim(),
      district: district.trim(),
      block: block.trim(),
      area: area.trim(),
      skills: skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      availability,
      emergencyContact: emergencyContact.trim(),
    });
    setSaving(false);
    if (!res.ok) {
      setMsg(res.error);
      return;
    }
    setVolunteer(res.user);
    setMsg(isOr ? 'ପ୍ରୋଫାଇଲ୍ ଅପଡେଟ୍ ହେଲା।' : 'Volunteer profile updated.');
  };

  return (
    <VolunteerLayout title={isOr ? 'ପ୍ରୋଫାଇଲ୍' : 'Profile'}>
      <div className="max-w-xl mx-auto">
        <Card className="p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy-900">
            {isOr ? 'ସ୍ୱେଚ୍ଛାସେବୀ ପ୍ରୋଫାଇଲ୍' : 'Volunteer Profile'}
          </h2>
          <form onSubmit={handleSave} className="space-y-4">
            <TextInput
              label={isOr ? 'ସମ୍ପୂର୍ଣ୍ଣ ନାମ' : 'Full Name'}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              onVoiceChange={setFullName}
              enableVoice
            />
            <TextInput
              label={isOr ? 'ମୋବାଇଲ୍ ନମ୍ବର' : 'Registered Mobile'}
              value={volunteer?.mobile || ''}
              disabled
              enableVoice={false}
            />
            <TextInput
              label={isOr ? 'ଇମେଲ୍' : 'Email'}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              enableVoice={false}
            />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <TextInput
                label={isOr ? 'ଜିଲ୍ଲା' : 'District'}
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                onVoiceChange={setDistrict}
                enableVoice
              />
              <TextInput
                label={isOr ? 'ବ୍ଲକ୍' : 'Block'}
                value={block}
                onChange={(e) => setBlock(e.target.value)}
                onVoiceChange={setBlock}
                enableVoice
              />
              <TextInput
                label={isOr ? 'ଗ୍ରାମ / ଅଞ୍ଚଳ' : 'Village / Area'}
                value={area}
                onChange={(e) => setArea(e.target.value)}
                onVoiceChange={setArea}
                enableVoice
              />
            </div>
            <TextInput
              label={isOr ? 'ଦକ୍ଷତା' : 'Skills'}
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              onVoiceChange={setSkillsText}
              enableVoice
            />
            <SelectField
              label={isOr ? 'ଉପଲବ୍ଧତା' : 'Availability'}
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              options={[
                { value: 'flexible', label: 'Flexible / Emergency Call' },
                { value: 'weekdays', label: 'Weekdays' },
                { value: 'weekends', label: 'Weekends' },
              ]}
            />
            <TextInput
              label={isOr ? 'ଜରୁରୀକାଳୀନ ଯୋଗାଯୋଗ' : 'Emergency Contact'}
              type="tel"
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              enableVoice={false}
            />

            {msg && (
              <p
                role="status"
                className="text-xs font-bold text-teal-800 flex items-center gap-1.5"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{msg}</span>
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={saving}
              leftIcon={<Save className="h-4 w-4" aria-hidden="true" />}
            >
              {isOr ? 'ସେଭ୍ କରନ୍ତୁ' : 'Save Profile'}
            </Button>
          </form>
        </Card>
      </div>
    </VolunteerLayout>
  );
}
