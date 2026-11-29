import { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  HeartPulse,
  Info,
  LifeBuoy,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  Utensils,
} from 'lucide-react';
import { AppShell } from '../components/layout';
import { Button, Card, LoadingState, StatusBadge } from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import {
  fetchVerifiedAssistanceContacts,
  type AssistanceCategory,
  type VerifiedAssistanceContact,
} from '../services/assistanceService';

export function NeedAssistancePage() {
  const { language, t } = useLanguage();

  const [selectedCategory, setSelectedCategory] = useState<AssistanceCategory | null>(null);
  const [contacts, setContacts] = useState<VerifiedAssistanceContact[]>([]);
  const [backendConnected, setBackendConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [location, setLocation] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [locationMessage, setLocationMessage] = useState('');
  const [calledNumber, setCalledNumber] = useState('112');

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    const res = await fetchVerifiedAssistanceContacts();
    setBackendConnected(res.backendConnected);
    setContacts(res.contacts);
    setLoading(false);
  }, []);

  const getLocation = () => {
    setLocationMessage(language === 'or' ? 'ଆପଣଙ୍କ ଅବସ୍ଥାନ ନିଆଯାଉଛି…' : 'Getting your location…');
    if (!navigator.geolocation) {
      setLocationMessage(language === 'or' ? 'ଏହି ଡିଭାଇସ୍‌ରେ ଅବସ୍ଥାନ ଉପଲବ୍ଧ ନାହିଁ। 112 କୁ କଲ୍ କରନ୍ତୁ ଏବଂ ନିଜ ଠିକଣା କୁହନ୍ତୁ।' : 'Location is unavailable on this device. Call 112 and tell them your location.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy });
        setLocationMessage('');
      },
      () => setLocationMessage(language === 'or' ? 'ଅବସ୍ଥାନ ମିଳିଲା ନାହିଁ। ଅନୁମତି ଦିଅନ୍ତୁ କିମ୍ବା 112 କୁ କଲ୍ କରି ନିଜ ଠିକଣା କୁହନ୍ତୁ।' : 'Could not get location. Allow location access, or call 112 and tell them your location.'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 }
    );
  };

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const categories: {
    id: AssistanceCategory;
    title: string;
    desc: string;
    icon: typeof LifeBuoy;
  }[] = [
    {
      id: 'rescue',
      title: t.assistanceDirectory.catRescueTitle,
      desc: t.assistanceDirectory.catRescueDesc,
      icon: LifeBuoy,
    },
    {
      id: 'medical',
      title: t.assistanceDirectory.catMedicalTitle,
      desc: t.assistanceDirectory.catMedicalDesc,
      icon: HeartPulse,
    },
    {
      id: 'food_water',
      title: t.assistanceDirectory.catFoodWaterTitle,
      desc: t.assistanceDirectory.catFoodWaterDesc,
      icon: Utensils,
    },
    {
      id: 'shelter',
      title: t.assistanceDirectory.catShelterTitle,
      desc: t.assistanceDirectory.catShelterDesc,
      icon: Building2,
    },
    {
      id: 'other',
      title: t.assistanceDirectory.catOtherTitle,
      desc: t.assistanceDirectory.catOtherDesc,
      icon: ShieldAlert,
    },
  ];

  const activeCategoryMeta = categories.find((c) => c.id === selectedCategory) || null;
  const activeContact = selectedCategory
    ? contacts.find((c) => c.category === selectedCategory) || null
    : null;

  const textLocationTo112 = () => {
    if (!location) return;
    const need = activeCategoryMeta?.title || (language === 'or' ? 'ଜରୁରୀ ସହାୟତା' : 'Emergency assistance');
    const mapsUrl = `https://maps.google.com/?q=${location.latitude},${location.longitude}`;
    const body = `${need}. I need emergency help. My location: ${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)} (accuracy about ${Math.round(location.accuracy)} m). Map: ${mapsUrl}`;
    const encodedBody = encodeURIComponent(body);
    const recipient = calledNumber.replace(/[^\d+]/g, '');
    const smsUrl = /iPhone|iPad|iPod/i.test(navigator.userAgent)
      ? `sms:${recipient}&body=${encodedBody}`
      : `sms:${recipient}?body=${encodedBody}`;
    window.location.href = smsUrl;
  };

  return (
    <AppShell title={t.assistanceDirectory.pageTitle} showBack>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge label={t.assistanceDirectory.guestBadge} tone="info" />
          <Button
            variant="ghost"
            loading={loading}
            leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            onClick={() => void loadDirectory()}
          >
            {t.assistanceDirectory.refreshBtn}
          </Button>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">{t.assistanceDirectory.subtitle}</p>
      </div>

      <Card className="space-y-3 border-red-200 bg-red-50/70">
        <div>
          <h2 className="text-base font-extrabold text-navy-900">{language === 'or' ? 'ତୁରନ୍ତ ସହାୟତା' : 'Get emergency help now'}</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">{language === 'or' ? '112 କୁ ସିଧା କଲ୍ କରନ୍ତୁ। କର୍ମଚାରୀଙ୍କ ଅନୁମୋଦନ ଦରକାର ନାହିଁ।' : 'Call 112 directly. No staff approval or app form is needed.'}</p>
        </div>
        <a href="tel:112" onClick={() => setCalledNumber('112')} className="w-full min-h-12 rounded-xl bg-red-600 px-4 py-3 text-center text-base font-bold text-white inline-flex items-center justify-center gap-2">
          <PhoneCall className="h-5 w-5" aria-hidden="true" />
          {language === 'or' ? '112 କୁ କଲ୍ କରନ୍ତୁ' : 'Call 112'}
        </a>
        <div className="flex flex-wrap gap-2 text-xs">
          <a href="tel:108" onClick={() => setCalledNumber('108')} className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-navy-900">{language === 'or' ? 'ଆମ୍ବୁଲାନ୍ସ 108' : 'Ambulance 108'}</a>
          <a href="tel:1070" onClick={() => setCalledNumber('1070')} className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-navy-900">{language === 'or' ? 'ରାଜ୍ୟ ଦୁର୍ଯୋଗ ନିୟନ୍ତ୍ରଣ କକ୍ଷ 1070' : 'State Disaster Control Room 1070'}</a>
        </div>
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs leading-relaxed text-slate-700">{language === 'or' ? 'GPS ଅବସ୍ଥାନ ଇଚ୍ଛାଧୀନ। ଅନୁମତି ଦେଲେ ଆପ୍ ଅବସ୍ଥାନ ଦେଖାଇବ। ଆପ୍ ଏହାକୁ 112 କୁ ସ୍ୱୟଂଚାଳିତ ଭାବେ ପଠାଏ ନାହିଁ। କଲ୍ କରି ଅବସ୍ଥାନ କୁହନ୍ତୁ କିମ୍ବା ନିଜେ ସେୟାର୍ କରନ୍ତୁ।' : 'GPS location is optional. If you allow it, the app shows your coordinates. It does not send them to 112 automatically. Call 112 and read out the coordinates, or choose to share them yourself.'}</p>
          <Button variant="secondary" onClick={getLocation}>{language === 'or' ? 'ମୋ ଅବସ୍ଥାନ ନିଅନ୍ତୁ' : 'Get my location'}</Button>
          {location && (
            <>
              <p className="break-all text-xs text-slate-700">{location.latitude.toFixed(6)}, {location.longitude.toFixed(6)} · ±{Math.round(location.accuracy)} m</p>
              <Button onClick={textLocationTo112}>{language === 'or' ? '112 କୁ ଅବସ୍ଥାନ ଟେକ୍ସଟ୍ କରନ୍ତୁ' : 'Text location to 112'}</Button>
              <p className="text-xs leading-relaxed text-slate-600">{language === 'or' ? `ଏହା ${calledNumber} କୁ ଅବସ୍ଥାନ ସହିତ SMS ଖସଡ଼ା ଖୋଲିବ। ଯାଞ୍ଚ କରି Send ଦବାନ୍ତୁ। SMS କାମ ନକଲେ କଲ୍ କରି ଅବସ୍ଥାନ କୁହନ୍ତୁ।` : `This opens a text draft to ${calledNumber} with your location. Review it and tap Send. If texting is unavailable, call that number and read out your location.`}</p>
            </>
          )}
          {locationMessage && <p role="status" className="text-xs text-slate-700">{locationMessage}</p>}
        </div>
      </Card>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-3">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={[
                  'w-full rounded-2xl border p-4 text-left transition-colors flex items-start gap-3.5',
                  isSelected
                    ? 'bg-royal-50/70 border-royal-600 shadow-sm'
                    : 'bg-white border-slate-200 shadow-card hover:border-royal-600',
                ].join(' ')}
              >
                <div
                  className={[
                    'h-11 w-11 rounded-xl flex items-center justify-center shrink-0',
                    isSelected ? 'bg-royal-600 text-white' : 'bg-slate-100 text-navy-900',
                  ].join(' ')}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1">
                  <h2 className="text-base font-bold text-navy-900">{cat.title}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{cat.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {activeCategoryMeta && !loading && (
        <Card
          className={
            activeContact?.phone
              ? 'border-teal-300 bg-teal-50/40 space-y-3'
              : 'border-amber-200 bg-amber-50/40 space-y-3'
          }
        >
          {backendConnected && activeContact?.phone ? (
            <>
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
                  {t.assistanceDirectory.verifiedNumberLabel}
                </p>
                <p className="text-2xl font-extrabold font-mono text-navy-900">
                  {activeContact.phone}
                </p>
                {(activeContact.departmentName || activeContact.sourceName) && (
                  <p className="text-xs text-slate-700">
                    {language === 'or'
                      ? activeContact.departmentNameOr || activeContact.departmentName
                      : activeContact.departmentName}
                    {activeContact.sourceName
                      ? ` • ${t.assistanceDirectory.sourceLabel}: ${activeContact.sourceName}`
                      : ''}
                  </p>
                )}
              </div>

              <a
                href={`tel:${activeContact.phone.replace(/\s+/g, '')}`}
                onClick={() => setCalledNumber(activeContact.phone?.replace(/\s+/g, '') || '112')}
                className="w-full min-h-12 px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-base inline-flex items-center justify-center gap-2 transition-colors"
              >
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
                <span>
                  {t.assistanceDirectory.tapToCallBtn} ({activeContact.phone})
                </span>
              </a>
            </>
          ) : (
            <div className="flex items-start gap-2.5">
              <Info className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-navy-900">
                  {t.assistanceDirectory.unavailableTitle}
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {t.assistanceDirectory.unavailableDesc}
                </p>
              </div>
            </div>
          )}
        </Card>
      )}
    </AppShell>
  );
}
