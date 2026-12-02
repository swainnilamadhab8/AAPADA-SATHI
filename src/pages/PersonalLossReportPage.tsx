import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Home,
  Info,
  PawPrint,
  ShieldCheck,
  Sprout,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AppShell } from '../components/layout';
import { DamageLocationPicker } from '../components/reporting';
import { GeotaggedPhotoCapture } from '../components/reporting/GeotaggedPhotoCapture';
import {
  Button,
  Card,
  ErrorState,
  FieldVoiceHelp,
  ListenButton,
  SearchableSelect,
  SelectField,
  StatusBadge,
  TextArea,
  TextInput,
} from '../components/ui';
import { useConnectivity } from '../context/ConnectivityContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  submitDamageReport,
  type DamageLocation,
  type PhotoEvidenceMetadata,
  type SubmitDamageResult,
  type UploadedPhoto,
} from '../services/damageReportService';
import {
  fetchOdishaLocationDirectory,
  type DistrictNode,
} from '../services/locationDirectoryService';
import { fetchCitizenProfile } from '../services/profileService';

export type PersonalLossDomain = 'house_shelter' | 'crop_agriculture' | 'livestock_poultry';

export interface PersonalLossReportPageProps {
  domain: PersonalLossDomain;
}

export function PersonalLossReportPage({ domain }: PersonalLossReportPageProps) {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const { addToQueue } = useConnectivity();
  const navigate = useNavigate();

  const [subType, setSubType] = useState('');
  const [secondaryType, setSecondaryType] = useState('');
  const [estimatedArea, setEstimatedArea] = useState('');
  const [animalCount, setAnimalCount] = useState('');
  const [description, setDescription] = useState('');

  const [districts, setDistricts] = useState<DistrictNode[]>([]);
  const [district, setDistrict] = useState('');
  const [block, setBlock] = useState('');
  const [gramPanchayat, setGramPanchayat] = useState('');
  const [village, setVillage] = useState('');

  const [location, setLocation] = useState<DamageLocation>({ mode: 'manual', locality: '' });
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [photoMeta, setPhotoMeta] = useState<PhotoEvidenceMetadata | null>(null);

  const [subTypeError, setSubTypeError] = useState<string | undefined>();
  const [secondaryError, setSecondaryError] = useState<string | undefined>();
  const [descError, setDescError] = useState<string | undefined>();
  const [addressError, setAddressError] = useState<string | undefined>();
  const [photoError, setPhotoError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState<SubmitDamageResult | null>(null);
  const [queuedNotice, setQueuedNotice] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);

  const detailsSectionRef = useRef<HTMLDivElement>(null);
  const locationSectionRef = useRef<HTMLDivElement>(null);
  const evidenceSectionRef = useRef<HTMLDivElement>(null);

  const submitLockRef = useRef(false);
  const clientRequestIdRef = useRef(
    `loss-${domain}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  );

  useEffect(() => {
    let active = true;
    void Promise.all([
      fetchOdishaLocationDirectory(),
      fetchCitizenProfile(language),
    ]).then(([locDir, profile]) => {
      if (!active) return;
      setDistricts(locDir.districts);
      if (profile.district) setDistrict((prev) => prev || profile.district || '');
      if (profile.block) setBlock((prev) => prev || profile.block || '');
      if (profile.gramPanchayat) setGramPanchayat((prev) => prev || profile.gramPanchayat || '');
      if (profile.village) setVillage((prev) => prev || profile.village || '');
    });
    return () => {
      active = false;
    };
  }, [language]);

  const selectedDistrictNode = useMemo(
    () => districts.find((d) => d.name === district || d.id === district) || null,
    [districts, district]
  );
  const blocks = useMemo(() => selectedDistrictNode?.blocks || [], [selectedDistrictNode]);
  const selectedBlockNode = useMemo(
    () => blocks.find((b) => b.name === block || b.id === block) || null,
    [blocks, block]
  );
  const gramPanchayats = useMemo(
    () => selectedBlockNode?.gramPanchayats || [],
    [selectedBlockNode]
  );
  const selectedGpNode = useMemo(
    () => gramPanchayats.find((gp) => gp.name === gramPanchayat || gp.id === gramPanchayat) || null,
    [gramPanchayats, gramPanchayat]
  );
  const villages = useMemo(() => selectedGpNode?.villages || [], [selectedGpNode]);

  const labelFor = (node: { name: string; odiaName?: string }) =>
    language === 'or' && node.odiaName ? `${node.odiaName} (${node.name})` : node.name;

  const domainConfig = useMemo(() => {
    if (domain === 'house_shelter') {
      return {
        pageTitle: t.citizenDashboard.cardHouseTitle,
        subtitle: t.citizenDashboard.cardHouseDesc,
        icon: Home,
        primaryLabel: language === 'or' ? 'କ୍ଷତିର ପ୍ରକାର' : 'Damage Type',
        primaryPlaceholder: language === 'or' ? 'କ୍ଷତିର ପ୍ରକାର ବାଛନ୍ତୁ' : 'Select damage type',
        primaryOptions:
          language === 'or'
            ? [
                { value: 'roof_damage', label: 'ଛାତ / ଚାଳ ଉଡ଼ିଯାଇଛି' },
                { value: 'wall_collapse', label: 'କାନ୍ଥ ଭାଙ୍ଗିଯାଇଛି' },
                { value: 'flood_water_entry', label: 'ଘରେ ବନ୍ୟା ପାଣି ପଶିଛି' },
                { value: 'full_collapse', label: 'ସମ୍ପୂର୍ଣ୍ଣ ଘର ଭାଙ୍ଗିଯାଇଛି' },
                { value: 'partial_damage', label: 'ଆଂଶିକ ଘର କ୍ଷତି' },
                { value: 'other', label: 'ଅନ୍ୟାନ୍ୟ ଆଶ୍ରୟସ୍ଥଳ କ୍ଷତି' },
              ]
            : [
                { value: 'roof_damage', label: 'Roof Blown Off / Damaged' },
                { value: 'wall_collapse', label: 'Wall Collapse' },
                { value: 'flood_water_entry', label: 'Flood Water Entry' },
                { value: 'full_collapse', label: 'Total House Collapse' },
                { value: 'partial_damage', label: 'Partial Structural Damage' },
                { value: 'other', label: 'Other Shelter Damage' },
              ],
        descLabel: language === 'or' ? 'କ୍ଷତିର ବିବରଣୀ' : 'Description of Damage',
        descPlaceholder:
          language === 'or'
            ? 'ଆପଣଙ୍କ ଘର କିମ୍ବା ଆଶ୍ରୟସ୍ଥଳର କି କ୍ଷତି ହୋଇଛି ଲେଖନ୍ତୁ କିମ୍ବା କୁହନ୍ତୁ...'
            : 'Describe the damage to your house or shelter...',
        descHelpEn: 'Say or type what part of your house or shelter was damaged.',
        descHelpOr: 'ଆପଣଙ୍କ ଘରର କେଉଁ ଅଂଶ ଭାଙ୍ଗିଛି କିମ୍ବା କ୍ଷତି ହୋଇଛି ଏଠାରେ କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।',
      };
    }
    if (domain === 'crop_agriculture') {
      return {
        pageTitle: t.citizenDashboard.cardCropTitle,
        subtitle: t.citizenDashboard.cardCropDesc,
        icon: Sprout,
        primaryLabel: language === 'or' ? 'ଫସଲର ପ୍ରକାର' : 'Crop Type',
        primaryPlaceholder: language === 'or' ? 'ଫସଲ ବାଛନ୍ତୁ' : 'Select crop type',
        primaryOptions:
          language === 'or'
            ? [
                { value: 'paddy', label: 'ଧାନ ଫସଲ' },
                { value: 'vegetables', label: 'ପନିପରିବା' },
                { value: 'pulses_oilseeds', label: 'ଡାଲି ଓ ତୈଳବୀଜ' },
                { value: 'horticulture', label: 'ଫଳ ଓ ଉଦ୍ୟାନ କୃଷି' },
                { value: 'cash_crop', label: 'ଆଖୁ / ଝୋଟ / ଅନ୍ୟାନ୍ୟ ଫସଲ' },
                { value: 'other', label: 'ଅନ୍ୟାନ୍ୟ ଫସଲ' },
              ]
            : [
                { value: 'paddy', label: 'Paddy / Rice' },
                { value: 'vegetables', label: 'Vegetables' },
                { value: 'pulses_oilseeds', label: 'Pulses / Oilseeds' },
                { value: 'horticulture', label: 'Horticulture / Fruit Crops' },
                { value: 'cash_crop', label: 'Sugarcane / Jute / Other Cash Crop' },
                { value: 'other', label: 'Other Crop' },
              ],
        secondaryLabel: language === 'or' ? 'କୃଷି କ୍ଷତିର ପ୍ରକାର' : 'Agriculture Damage Type',
        secondaryPlaceholder: language === 'or' ? 'କ୍ଷତିର ପ୍ରକାର ବାଛନ୍ତୁ' : 'Select damage type',
        secondaryOptions:
          language === 'or'
            ? [
                { value: 'submerged', label: 'ଜମିରେ ବନ୍ୟା ପାଣି ଜମି ରହିଛି' },
                { value: 'wind_lodging', label: 'ଝଡ଼ ପବନରେ ଫସଲ ନଷ୍ଟ' },
                { value: 'sand_casting', label: 'ବାଲି ଚରି ଜମି ନଷ୍ଟ' },
                { value: 'crop_rot', label: 'ବର୍ଷା ଯୋଗୁଁ ଫସଲ ସଢ଼ିଯାଇଛି' },
                { value: 'other', label: 'ଅନ୍ୟାନ୍ୟ କୃଷି କ୍ଷତି' },
              ]
            : [
                { value: 'submerged', label: 'Submerged / Flooded Field' },
                { value: 'wind_lodging', label: 'Cyclone / Wind Damage' },
                { value: 'sand_casting', label: 'Sand Casting / Soil Erosion' },
                { value: 'crop_rot', label: 'Post-Rain Spoilage' },
                { value: 'other', label: 'Other Agriculture Damage' },
              ],
        descLabel: language === 'or' ? 'ଫସଲ କ୍ଷତି ବିବରଣୀ' : 'Description',
        descPlaceholder:
          language === 'or'
            ? 'ଫସଲ ଓ ଚାଷଜମିର କି କ୍ଷତି ହୋଇଛି ଲେଖନ୍ତୁ କିମ୍ବା କୁହନ୍ତୁ...'
            : 'Describe the damage to your crops or land...',
        descHelpEn: 'Explain which crop was affected and what happened in your field.',
        descHelpOr: 'ଆପଣଙ୍କ କେଉଁ ଫସଲ ନଷ୍ଟ ହୋଇଛି ଏବଂ ଜମିର ଅବସ୍ଥା କିପରି ଅଛି ଏଠାରେ କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।',
      };
    }
    return {
      pageTitle: t.citizenDashboard.cardLivestockTitle,
      subtitle: t.citizenDashboard.cardLivestockDesc,
      icon: PawPrint,
      primaryLabel: language === 'or' ? 'ପଶୁ / କୁକୁଡ଼ାର ପ୍ରକାର' : 'Animal Type',
      primaryPlaceholder: language === 'or' ? 'ପଶୁ ବାଛନ୍ତୁ' : 'Select animal type',
      primaryOptions:
        language === 'or'
          ? [
              { value: 'cattle', label: 'ଗାଈ / ମଇଁଷି (ଗୋପାଳନ)' },
              { value: 'goat', label: 'ଛେଳି' },
              { value: 'sheep', label: 'ମେଣ୍ଢା' },
              { value: 'poultry', label: 'କୁକୁଡ଼ା / ବତକ' },
              { value: 'other', label: 'ଅନ୍ୟାନ୍ୟ ପଶୁ' },
            ]
          : [
              { value: 'cattle', label: 'Cattle (Cow / Buffalo)' },
              { value: 'goat', label: 'Goat' },
              { value: 'sheep', label: 'Sheep' },
              { value: 'poultry', label: 'Poultry (Chicken / Duck)' },
              { value: 'other', label: 'Other Animal' },
            ],
      secondaryLabel: language === 'or' ? 'କ୍ଷତି କିମ୍ବା ପ୍ରଭାବର ପ୍ରକାର' : 'Type of Loss or Impact',
      secondaryPlaceholder: language === 'or' ? 'କ୍ଷତିର ପ୍ରକାର ବାଛନ୍ତୁ' : 'Select loss type',
      secondaryOptions:
        language === 'or'
          ? [
              { value: 'loss_death', label: 'ପଶୁ / କୁକୁଡ଼ା ମୃତ୍ୟୁ' },
              { value: 'injury', label: 'ଗୁରୁତର ଆଘାତ' },
              { value: 'shed_damaged', label: 'ଗୁହାଳ / କୁକୁଡ଼ା ଫାର୍ମ ଭାଙ୍ଗିଛି' },
              { value: 'swept_away', label: 'ବନ୍ୟାରେ ଭାସିଯାଇଛନ୍ତି' },
              { value: 'other', label: 'ଅନ୍ୟାନ୍ୟ କ୍ଷତି' },
            ]
          : [
              { value: 'loss_death', label: 'Death / Loss' },
              { value: 'injury', label: 'Serious Injury' },
              { value: 'shed_damaged', label: 'Animal Shed Damaged' },
              { value: 'swept_away', label: 'Swept Away / Missing' },
              { value: 'other', label: 'Other Impact' },
            ],
      descLabel: language === 'or' ? 'କ୍ଷତିର ବିବରଣୀ' : 'Description',
      descPlaceholder:
        language === 'or'
          ? 'ପଶୁ କିମ୍ବା କୁକୁଡ଼ା କ୍ଷତି ବିଷୟରେ ଲେଖନ୍ତୁ କିମ୍ବା କୁହନ୍ତୁ...'
          : 'Describe the livestock or poultry loss...',
      descHelpEn: 'Describe how your animals or poultry were affected.',
      descHelpOr: 'ଆପଣଙ୍କ ଗୃହପାଳିତ ପଶୁ କିମ୍ବା କୁକୁଡ଼ା କିପରି କ୍ଷତିଗ୍ରସ୍ତ ହୋଇଛନ୍ତି କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।',
    };
  }, [domain, language, t]);

  const validateForm = (): boolean => {
    let valid = true;
    if (!subType) {
      setSubTypeError(
        language === 'or' ? 'ଦୟାକରି ଗୋଟିଏ ବିକଳ୍ପ ବାଛନ୍ତୁ।' : 'Please select an option.'
      );
      valid = false;
    } else {
      setSubTypeError(undefined);
    }

    if ((domain === 'crop_agriculture' || domain === 'livestock_poultry') && !secondaryType) {
      setSecondaryError(
        language === 'or' ? 'ଦୟାକରି କ୍ଷତିର ପ୍ରକାର ବାଛନ୍ତୁ।' : 'Please select the damage or loss type.'
      );
      valid = false;
    } else {
      setSecondaryError(undefined);
    }

    if (!description.trim()) {
      setDescError(
        language === 'or'
          ? 'ଦୟାକରି କ୍ଷତିର ସଂକ୍ଷିପ୍ତ ବିବରଣୀ ଦିଅନ୍ତୁ।'
          : 'Please enter a short description of the damage.'
      );
      valid = false;
    } else {
      setDescError(undefined);
    }

    if (!district || !village.trim()) {
      setAddressError(
        language === 'or'
          ? 'ଦୟାକରି ଜିଲ୍ଲା ଏବଂ ଗ୍ରାମର ନାମ ଦିଅନ୍ତୁ।'
          : 'Please select District and enter Village name.'
      );
      valid = false;
    } else {
      setAddressError(undefined);
    }

    const hasPhoto = photos.length > 0;
    const hasGps =
      photoMeta !== null &&
      typeof photoMeta.latitude === 'number' &&
      Number.isFinite(photoMeta.latitude) &&
      typeof photoMeta.longitude === 'number' &&
      Number.isFinite(photoMeta.longitude);

    if (!hasPhoto) {
      setPhotoError(
        language === 'or'
          ? 'ଦୟାକରି କମ୍‌ରେ ଗୋଟିଏ କ୍ଷତି ଫଟୋ ଅପଲୋଡ୍ କରନ୍ତୁ।'
          : 'Please take or upload at least one damage photo.'
      );
      valid = false;
    } else if (!hasGps) {
      setPhotoError(
        language === 'or'
          ? 'ଫଟୋ ସହିତ GPS ଲୋକେସନ୍ ତଥ୍ୟ ଆବଶ୍ୟକ। ଲୋକେସନ୍ ଅନୁମତି ଅନ୍ କରନ୍ତୁ କିମ୍ବା GPS ଥିବା ଫଟୋ ଦିଅନ୍ତୁ।'
          : 'Usable GPS location is required with your photo. Enable location permission or upload a geotagged photo.'
      );
      valid = false;
    } else {
      setPhotoError(undefined);
    }

    return valid;
  };

  const handleReviewStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSubmitError(null);
    setIsReviewing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEditSection = (section: 'details' | 'location' | 'evidence') => {
    setIsReviewing(false);
    setSubmitError(null);
    const targetRef =
      section === 'details'
        ? detailsSectionRef
        : section === 'location'
          ? locationSectionRef
          : evidenceSectionRef;
    requestAnimationFrame(() => {
      targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const handleConfirmSubmit = async () => {
    if (submitLockRef.current) return;
    if (!validateForm()) {
      setIsReviewing(false);
      return;
    }

    const effectiveLat = photoMeta?.latitude ?? location.latitude;
    const effectiveLon = photoMeta?.longitude ?? location.longitude;
    const whereSummary = [village, gramPanchayat, block, district].filter(Boolean).join(', ');
    const finalLocation: DamageLocation = {
      mode: location.mode === 'map' ? 'map' : 'gps',
      locality: location.locality.trim() || whereSummary,
      latitude: effectiveLat ?? undefined,
      longitude: effectiveLon ?? undefined,
    };

    const detailsSummary = [
      `${domainConfig.primaryLabel}: ${subType}`,
      secondaryType ? `${domainConfig.secondaryLabel}: ${secondaryType}` : '',
      estimatedArea.trim() ? `Estimated Area: ${estimatedArea.trim()}` : '',
      animalCount.trim() ? `Affected Count: ${animalCount.trim()}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    submitLockRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        await addToQueue({
          id: `q-${Date.now()}`,
          userId: user?.id || 'citizen',
          formType: 'damage',
          clientRequestId: clientRequestIdRef.current,
          title: `${domainConfig.pageTitle} — ${whereSummary}`,
          payload: {
            category: domain,
            location: finalLocation,
            whatHappened: description.trim(),
            whereHappened: whereSummary,
            additionalDetails: detailsSummary,
            clientRequestId: clientRequestIdRef.current,
          },
          attachments: photos.map((p) => ({
            id: p.id,
            name: p.fileName,
            type: p.mimeType,
            sizeBytes: p.sizeBytes,
            blob: p.file,
          })),
          photoCount: photos.length,
          createdAt: new Date().toISOString(),
          attempts: 0,
          status: 'PENDING_SYNC',
        });
        setQueuedNotice(true);
        return;
      }

      const res = await submitDamageReport({
        category: domain,
        photos,
        location: finalLocation,
        whatHappened: description.trim(),
        whereHappened: whereSummary,
        additionalDetails: detailsSummary,
        clientRequestId: clientRequestIdRef.current,
        requireGeotaggedPhoto: true,
        personalLossDetails: {
          lossDomain: domain,
          subType: secondaryType ? `${subType}:${secondaryType}` : subType,
          district,
          block,
          gramPanchayat,
          village,
          estimatedArea: estimatedArea.trim() || undefined,
          animalCount: animalCount.trim() || undefined,
          photoEvidenceMeta: photoMeta || undefined,
        },
      });

      if (res.ok) {
        setSubmitResult(res);
      } else if (res.reason === 'auth_required') {
        navigate(ROUTES.login);
      } else {
        setSubmitError(res.message || t.damageReport.submitErrorDesc);
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (queuedNotice) {
    return (
      <AppShell title={domainConfig.pageTitle} showBack>
        <Card className="text-center py-6 space-y-4">
          <CheckCircle2 className="h-10 w-10 text-amber-600 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-navy-900">
              {language === 'or' ? 'ଅଫଲାଇନ୍‌ରେ ସୁରକ୍ଷିତ ରହିଛି' : 'Saved Offline for Sync'}
            </h2>
            <p className="text-sm text-slate-600">
              {language === 'or'
                ? 'ଇଣ୍ଟରନେଟ୍ ଆସିବା ମାତ୍ରେ ଆପଣଙ୍କ ରିପୋର୍ଟ ଆପେଆପେ ଦାଖଲ ହେବ।'
                : 'Your report is saved on this device and will sync automatically when internet returns.'}
            </p>
          </div>
          <Button variant="primary" fullWidth onClick={() => navigate(ROUTES.dashboard)}>
            {t.nav.dashboard}
          </Button>
        </Card>
      </AppShell>
    );
  }

  if (submitResult && submitResult.ok) {
    return (
      <AppShell title={domainConfig.pageTitle} showBack>
        <Card className="border-teal-200 text-center space-y-4 py-6">
          <div className="mx-auto h-14 w-14 rounded-full bg-teal-50 text-teal-600 flex items-center justify-center">
            <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <StatusBadge
              label={t.damageReport.submittedStatusLabel}
              tone="success"
              icon={<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />}
            />
            <h2 className="text-xl font-bold text-navy-900">{t.damageReport.submittedTitle}</h2>
            {submitResult.referenceId && (
              <p className="text-xs font-mono font-bold text-royal-700">
                {t.damageReport.submittedRefLabel}: {submitResult.referenceId}
              </p>
            )}
            <p className="text-sm text-slate-600">
              {user?.name ? `${user.name} — ` : ''}
              {submitResult.assignedDepartment || t.damageReport.whatHappensNextDesc}
            </p>
          </div>
          <div className="pt-2 space-y-2">
            <ListenButton
              text={`${t.damageReport.submittedTitle}. ${submitResult.referenceId || ''}`}
            />
            <Button variant="primary" fullWidth onClick={() => navigate(ROUTES.myReports)}>
              {t.citizenDashboard.cardStatusTitle}
            </Button>
            <Button variant="outline" fullWidth onClick={() => navigate(ROUTES.dashboard)}>
              {t.nav.dashboard}
            </Button>
          </div>
        </Card>
      </AppShell>
    );
  }

  const DomainIcon = domainConfig.icon;

  return (
    <AppShell title={domainConfig.pageTitle} showBack>
      <Card className="border-royal-200 bg-royal-50/40 space-y-2">
        <div className="flex items-start gap-3">
          <div className="h-11 w-11 rounded-xl bg-royal-600 text-white flex items-center justify-center shrink-0">
            <DomainIcon className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-base font-bold text-navy-900">{domainConfig.pageTitle}</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{domainConfig.subtitle}</p>
          </div>
        </div>
        <ListenButton
          text={`${domainConfig.pageTitle}. ${domainConfig.subtitle}`}
        />
      </Card>

      {isReviewing ? (
        <div className="space-y-4">
          <Card className="border-royal-200 bg-royal-50/50 space-y-2">
            <div className="flex items-start gap-2.5">
              <Info className="h-5 w-5 text-royal-700 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-navy-900">
                  {language === 'or'
                    ? 'ଚୂଡ଼ାନ୍ତ ଦାଖଲ ପୂର୍ବରୁ ରିପୋର୍ଟ ସମୀକ୍ଷା କରନ୍ତୁ'
                    : 'Review Your Report Before Final Submission'}
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {language === 'or'
                    ? 'ଦୟାକରି ଆପଣଙ୍କ ରିପୋର୍ଟ ସତର୍କତାର ସହିତ ଯାଞ୍ଚ କରନ୍ତୁ। ଚୂଡ଼ାନ୍ତ ଦାଖଲ ପରେ, ଆପଣଙ୍କ ରିପୋର୍ଟ ସମୀକ୍ଷା ପାଇଁ ଷ୍ଟାଫ୍ ଅଧିକାରୀଙ୍କ ନିକଟକୁ ପଠାଯିବ।'
                    : 'Please check your report carefully. After final submission, your report will be sent to the Staff Officer for review.'}
                </p>
              </div>
            </div>
          </Card>

          <Card className="divide-y divide-slate-100 text-sm" padding="none">
            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  {language === 'or' ? 'ବର୍ଗ ଓ କ୍ଷତି ବିବରଣୀ' : 'Category & Loss Details'}
                </p>
                <p className="text-base font-bold text-navy-900">{domainConfig.pageTitle}</p>
                <p className="text-xs text-slate-700">
                  <strong>{domainConfig.primaryLabel}:</strong>{' '}
                  {domainConfig.primaryOptions.find((o) => o.value === subType)?.label || subType}
                </p>
                {domainConfig.secondaryLabel && secondaryType && (
                  <p className="text-xs text-slate-700">
                    <strong>{domainConfig.secondaryLabel}:</strong>{' '}
                    {domainConfig.secondaryOptions?.find((o) => o.value === secondaryType)?.label ||
                      secondaryType}
                  </p>
                )}
                {estimatedArea.trim() && (
                  <p className="text-xs text-slate-700">
                    <strong>{language === 'or' ? 'କ୍ଷତିଗ୍ରସ୍ତ ଜମି:' : 'Estimated Area:'}</strong>{' '}
                    {estimatedArea}
                  </p>
                )}
                {animalCount.trim() && (
                  <p className="text-xs text-slate-700">
                    <strong>{language === 'or' ? 'ପଶୁ ସଂଖ୍ୟା:' : 'Animals Affected:'}</strong>{' '}
                    {animalCount}
                  </p>
                )}
                <p className="text-xs text-slate-700 pt-1">{description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleEditSection('details')}
                className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 min-h-9 px-2.5 rounded-lg hover:bg-royal-50 shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.damageReport.editBtn}</span>
              </button>
            </div>

            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  {language === 'or' ? 'ନାଗରିକ ଓ ଠିକଣା ବିବରଣୀ' : 'Citizen & Location Details'}
                </p>
                {user?.name && (
                  <p className="text-xs text-slate-700">
                    <strong>{language === 'or' ? 'ନାଗରିକ:' : 'Citizen:'}</strong> {user.name}
                  </p>
                )}
                <p className="text-xs text-slate-800 font-semibold">
                  {[village, gramPanchayat, block, district].filter(Boolean).join(', ')}
                </p>
                {typeof (photoMeta?.latitude ?? location.latitude) === 'number' &&
                  typeof (photoMeta?.longitude ?? location.longitude) === 'number' && (
                    <p className="text-[11px] font-mono text-slate-500">
                      GPS: {(photoMeta?.latitude ?? location.latitude)?.toFixed(5)},{' '}
                      {(photoMeta?.longitude ?? location.longitude)?.toFixed(5)}
                    </p>
                  )}
              </div>
              <button
                type="button"
                onClick={() => handleEditSection('location')}
                className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 min-h-9 px-2.5 rounded-lg hover:bg-royal-50 shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.damageReport.editBtn}</span>
              </button>
            </div>

            <div className="p-4 flex items-start justify-between gap-3">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  {language === 'or'
                    ? `ଅପଲୋଡ୍ ହୋଇଥିବା ଫଟୋ (${photos.length})`
                    : `Uploaded Photographs (${photos.length})`}
                </p>
                <div className="flex flex-wrap gap-2">
                  {photos.map((p) => (
                    <img
                      key={p.id}
                      src={p.previewUrl}
                      alt={p.fileName || 'Uploaded damage photo'}
                      className="h-16 w-16 rounded-xl object-cover border border-slate-200"
                    />
                  ))}
                </div>
                {photoMeta?.capturedAt && (
                  <p className="text-[11px] text-slate-500">
                    {language === 'or' ? 'ଫଟୋ ସମୟ:' : 'Captured:'}{' '}
                    {new Date(photoMeta.capturedAt).toLocaleString()}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleEditSection('evidence')}
                className="inline-flex items-center gap-1 text-xs font-bold text-royal-600 min-h-9 px-2.5 rounded-lg hover:bg-royal-50 shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.damageReport.editBtn}</span>
              </button>
            </div>
          </Card>

          {submitError && (
            <ErrorState title={t.damageReport.submitErrorTitle} description={submitError} />
          )}

          <div className="grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => setIsReviewing(false)}
            >
              {language === 'or' ? 'ରିପୋର୍ଟ ସଂଶୋଧନ କରନ୍ତୁ' : 'Edit Report'}
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={submitting}
              onClick={() => void handleConfirmSubmit()}
            >
              {language === 'or' ? 'ନିଶ୍ଚିତ କରି ଦାଖଲ କରନ୍ତୁ' : 'Confirm & Submit'}
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleReviewStep} noValidate className="space-y-4">
          <div ref={detailsSectionRef}>
            <Card className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-navy-900">
                {domainConfig.primaryLabel} <span className="text-red-600">*</span>
              </label>
              <FieldVoiceHelp
                label={domainConfig.primaryLabel}
                enGuidance={`Choose the ${domainConfig.primaryLabel.toLowerCase()} from the list.`}
                orGuidance="ତାଲିକାରୁ ସଠିକ୍ ବିକଳ୍ପ ବାଛନ୍ତୁ।"
              />
            </div>
            <SelectField
              label=""
              placeholder={domainConfig.primaryPlaceholder}
              options={domainConfig.primaryOptions}
              value={subType}
              error={subTypeError}
              onChange={(e) => {
                setSubType(e.target.value);
                setSubTypeError(undefined);
              }}
            />
          </div>

          {domainConfig.secondaryLabel && domainConfig.secondaryOptions && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-bold text-navy-900">
                  {domainConfig.secondaryLabel} <span className="text-red-600">*</span>
                </label>
                <FieldVoiceHelp
                  label={domainConfig.secondaryLabel}
                  enGuidance={`Select the ${domainConfig.secondaryLabel.toLowerCase()}.`}
                  orGuidance="କ୍ଷତିର ପ୍ରକାର ଏଠାରେ ବାଛନ୍ତୁ।"
                />
              </div>
              <SelectField
                label=""
                placeholder={domainConfig.secondaryPlaceholder}
                options={domainConfig.secondaryOptions}
                value={secondaryType}
                error={secondaryError}
                onChange={(e) => {
                  setSecondaryType(e.target.value);
                  setSecondaryError(undefined);
                }}
              />
            </div>
          )}

          {domain === 'crop_agriculture' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-bold text-navy-900">
                  {language === 'or'
                    ? 'ଆନୁମାନିକ କ୍ଷତିଗ୍ରସ୍ତ ଜମି (ଇଚ୍ଛାଧୀନ)'
                    : 'Estimated Affected Area (Optional)'}
                </label>
                <FieldVoiceHelp
                  label="Estimated Affected Area"
                  enGuidance="Say or enter approximate affected land area in acres or decimals, if known."
                  orGuidance="ଯଦି ଜଣାଅଛି, ତେବେ କେତେ ଏକର କିମ୍ବା ଡିସିମିଲ୍ ଜମି କ୍ଷତି ହୋଇଛି କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।"
                />
              </div>
              <TextInput
                label=""
                placeholder={language === 'or' ? 'ଉଦାହରଣ: ୨ ଏକର' : 'e.g. 2 acres'}
                enableVoice
                value={estimatedArea}
                onChange={(e) => setEstimatedArea(e.target.value)}
              />
            </div>
          )}

          {domain === 'livestock_poultry' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-sm font-bold text-navy-900">
                  {language === 'or'
                    ? 'କ୍ଷତିଗ୍ରସ୍ତ ପଶୁ / କୁକୁଡ଼ା ସଂଖ୍ୟା (ଇଚ୍ଛାଧୀନ)'
                    : 'Number of Animals Affected (Optional)'}
                </label>
                <FieldVoiceHelp
                  label="Number of Animals Affected"
                  enGuidance="Enter how many animals or birds were affected, if known."
                  orGuidance="କେତୋଟି ପଶୁ କିମ୍ବା କୁକୁଡ଼ା କ୍ଷତିଗ୍ରସ୍ତ ହୋଇଛନ୍ତି ସଂଖ୍ୟା ଲେଖନ୍ତୁ।"
                />
              </div>
              <TextInput
                label=""
                type="number"
                inputMode="numeric"
                min={1}
                placeholder={language === 'or' ? 'ଉଦାହରଣ: 3' : 'e.g. 3'}
                value={animalCount}
                onChange={(e) => setAnimalCount(e.target.value)}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-navy-900">
                {domainConfig.descLabel} <span className="text-red-600">*</span>
              </label>
              <FieldVoiceHelp
                label={domainConfig.descLabel}
                enGuidance={domainConfig.descHelpEn}
                orGuidance={domainConfig.descHelpOr}
              />
            </div>
            <TextArea
              label=""
              placeholder={domainConfig.descPlaceholder}
              required
              enableVoice
              rows={4}
              error={descError}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setDescError(undefined);
              }}
            />
          </div>
        </Card>
          </div>

        {/* Address & Location */}
          <div ref={locationSectionRef}>
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-navy-900">
              {language === 'or' ? 'ଠିକଣା ଓ ସ୍ଥାନ' : 'Location Details'}
            </h3>
            <FieldVoiceHelp
              label="Location Details"
              enGuidance="Select your District, Block, Gram Panchayat, and Village."
              orGuidance="ଆପଣଙ୍କ ଜିଲ୍ଲା, ବ୍ଲକ୍, ଗ୍ରାମ ପଞ୍ଚାୟତ ଏବଂ ଗ୍ରାମର ନାମ ବାଛନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।"
            />
          </div>

          <SearchableSelect
            label={`${t.profile.district} *`}
            placeholder={t.profile.districtSelect}
            searchPlaceholder={t.profile.searchOptionPlaceholder}
            emptyText={t.profile.noMatchingLocations}
            value={selectedDistrictNode?.name || district}
            options={districts.map((d) => ({ value: d.name, label: labelFor(d) }))}
            onChange={(nextDistrict) => {
              setDistrict(nextDistrict);
              setBlock('');
              setGramPanchayat('');
              setVillage('');
              setAddressError(undefined);
            }}
          />

          <SearchableSelect
            label={t.profile.block}
            placeholder={t.profile.blockSelect}
            searchPlaceholder={t.profile.searchOptionPlaceholder}
            emptyText={t.profile.noMatchingLocations}
            disabled={!selectedDistrictNode}
            value={selectedBlockNode?.name || block}
            options={blocks.map((b) => ({ value: b.name, label: labelFor(b) }))}
            onChange={(nextBlock) => {
              setBlock(nextBlock);
              setGramPanchayat('');
              setVillage('');
            }}
          />

          <SearchableSelect
            label={t.profile.gramPanchayat}
            placeholder={t.profile.gpSelect}
            searchPlaceholder={t.profile.searchOptionPlaceholder}
            emptyText={t.profile.noMatchingLocations}
            disabled={!selectedBlockNode}
            value={selectedGpNode?.name || gramPanchayat}
            options={gramPanchayats.map((gp) => ({ value: gp.name, label: labelFor(gp) }))}
            onChange={(nextGp) => {
              setGramPanchayat(nextGp);
              setVillage('');
            }}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-bold text-navy-900">
                {t.profile.village} <span className="text-red-600">*</span>
              </label>
              <FieldVoiceHelp
                label={t.profile.village}
                enGuidance="Enter or say your village name here."
                orGuidance="ଏଠାରେ ଆପଣଙ୍କ ଗ୍ରାମର ନାମ କୁହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।"
              />
            </div>
            {villages.length > 0 ? (
              <SearchableSelect
                label=""
                placeholder={t.profile.villageSelect}
                searchPlaceholder={t.profile.searchOptionPlaceholder}
                emptyText={t.profile.noMatchingLocations}
                value={village}
                options={villages.map((v) => ({ value: v.name, label: labelFor(v) }))}
                onChange={(nextVillage) => {
                  setVillage(nextVillage);
                  setAddressError(undefined);
                }}
              />
            ) : (
              <TextInput
                label=""
                placeholder={
                  language === 'or' ? 'ଗ୍ରାମର ନାମ ଲେଖନ୍ତୁ କିମ୍ବା କୁହନ୍ତୁ' : 'Enter or say village name'
                }
                enableVoice
                value={village}
                onChange={(e) => {
                  setVillage(e.target.value);
                  setAddressError(undefined);
                }}
              />
            )}
          </div>

          {addressError && (
            <p role="alert" className="text-xs font-semibold text-red-700">
              {addressError}
            </p>
          )}

              <div className="pt-2 border-t border-slate-100">
                <DamageLocationPicker value={location} onChange={setLocation} />
              </div>
            </Card>
          </div>

          {/* Mandatory Geotagged Photo */}
          <div ref={evidenceSectionRef}>
            <GeotaggedPhotoCapture
              category={domain}
              photos={photos}
              photoMeta={photoMeta}
              error={photoError}
              onChange={(nextPhotos, nextMeta) => {
                setPhotos(nextPhotos);
                setPhotoMeta(nextMeta);
                setPhotoError(undefined);
              }}
            />
          </div>

          {submitError && <ErrorState title={t.damageReport.submitErrorTitle} description={submitError} />}

          <Button type="submit" variant="primary" size="lg" fullWidth>
            {language === 'or' ? 'ରିପୋର୍ଟ ସମୀକ୍ଷା କରନ୍ତୁ' : 'Review Report'}
          </Button>
        </form>
      )}
    </AppShell>
  );
}
