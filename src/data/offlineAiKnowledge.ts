import type { Language } from '../i18n/types';
import type { AiQuickActionId } from '../services/aiSahayataService';

export interface OfflineGuidanceTopic {
  id: string;
  category:
    | 'cyclone'
    | 'flood'
    | 'kit'
    | 'evacuation'
    | 'shelter'
    | 'post_disaster'
    | 'app_help';
  titleEn: string;
  titleOr: string;
  summaryEn: string;
  summaryOr: string;
  stepsEn: string[];
  stepsOr: string[];
  keywords: string[];
  quickActions: AiQuickActionId[];
}

export const OFFLINE_AI_TOPICS: OfflineGuidanceTopic[] = [
  {
    id: 'cyclone-prep',
    category: 'cyclone',
    titleEn: 'Cyclone Preparedness',
    titleOr: 'ବାତ୍ୟା ପ୍ରସ୍ତୁତି',
    summaryEn: 'Essential actions before and during a cyclone warning.',
    summaryOr: 'ବାତ୍ୟା ସତର୍କତା ପୂର୍ବରୁ ଏବଂ ସମୟରେ ଜରୁରୀ ପଦକ୍ଷେପ।',
    stepsEn: [
      'Stay indoors in the strongest room away from glass windows.',
      'Keep your phone charged and store emergency numbers (112, 1070, 1077).',
      'Secure loose roof sheets, outdoor items, and turn off main gas/electricity if flooding starts.',
      'Follow official IMD/OSDMA advisories and do not step out during the calm eye of the storm.',
    ],
    stepsOr: [
      'କାଚ ଝରକାରୁ ଦୂରରେ ଘରର ସବୁଠାରୁ ସୁରକ୍ଷିତ କୋଠରୀରେ ରୁହନ୍ତୁ।',
      'ଫୋନ୍ ଚାର୍ଜ ରଖନ୍ତୁ ଏବଂ ଜରୁରୀ ନମ୍ବର (112, 1070, 1077) ସେଭ୍ ରଖନ୍ତୁ।',
      'ଛାତର ଢିଲା ଜିନିଷ ବାନ୍ଧନ୍ତୁ ଏବଂ ପାଣି ପଶିଲେ ବିଦ୍ୟୁତ୍/ଗ୍ୟାସ୍ ବନ୍ଦ କରନ୍ତୁ।',
      'ସରକାରୀ IMD/OSDMA ସୂଚନା ମାନନ୍ତୁ ଏବଂ ବାତ୍ୟାର ଶାନ୍ତ ସମୟରେ ବାହାରକୁ ଯାଆନ୍ତୁ ନାହିଁ।',
    ],
    keywords: ['cyclone', 'wind', 'storm', 'ବାତ୍ୟା', 'ପବନ', 'ଝଡ଼'],
    quickActions: ['alerts', 'shelters'],
  },
  {
    id: 'flood-safety',
    category: 'flood',
    titleEn: 'Flood Safety',
    titleOr: 'ବନ୍ୟା ସୁରକ୍ଷା',
    summaryEn: 'How to stay safe during rising water and waterlogging.',
    summaryOr: 'ପାଣି ବଢ଼ିବା ଓ ଜଳବନ୍ଦୀ ସମୟରେ ସୁରକ୍ଷିତ ରହିବାର ଉପାୟ।',
    stepsEn: [
      'Move immediately to higher ground or an upper floor if water enters.',
      'Never walk, swim, or drive through fast-moving floodwater.',
      'Stay away from submerged electric poles, transformers, and fallen wires.',
      'Drink only boiled or chlorinated water and avoid flood-contaminated food.',
    ],
    stepsOr: [
      'ପାଣି ପଶିଲେ ତୁରନ୍ତ ଉଚ୍ଚ ସ୍ଥାନ କିମ୍ବା ଉପର ମହଲାକୁ ଯାଆନ୍ତୁ।',
      'ପ୍ରବାହିତ ବନ୍ୟା ପାଣିରେ ଚାଲନ୍ତୁ, ପହଁରନ୍ତୁ କିମ୍ବା ଗାଡ଼ି ଚଳାନ୍ତୁ ନାହିଁ।',
      'ପାଣିରେ ବୁଡ଼ିଥିବା ବିଦ୍ୟୁତ୍ ଖୁଣ୍ଟ ଓ ଛିଣ୍ଡିଥିବା ତାରଠାରୁ ଦୂରରେ ରୁହନ୍ତୁ।',
      'କେବଳ ଫୁଟା କିମ୍ବା ବିଶୁଦ୍ଧ ପାଣି ପିଅନ୍ତୁ।',
    ],
    keywords: ['flood', 'water', 'drowning', 'rain', 'ବନ୍ୟା', 'ପାଣି', 'ବର୍ଷା'],
    quickActions: ['shelters', 'emergency_map'],
  },
  {
    id: 'emergency-kit',
    category: 'kit',
    titleEn: 'Emergency Kit Checklist',
    titleOr: 'ଜରୁରୀ କିଟ୍ ତାଲିକା',
    summaryEn: 'Items to pack in a waterproof grab-and-go bag.',
    summaryOr: 'ଜଳନିରୋଧୀ ବ୍ୟାଗରେ ରଖିବା ପାଇଁ ଜରୁରୀ ସାମଗ୍ରୀ।',
    stepsEn: [
      'Drinking water (at least 3 litres per person per day) and dry food/biscuits.',
      'Torch/flashlight, extra batteries, power bank, and whistle.',
      'First-aid kit, regular prescription medicines, ORS packets.',
      'Important documents (ID/Aadhaar/bank passbook) in a waterproof pouch and some cash.',
    ],
    stepsOr: [
      'ପିଇବା ପାଣି (ଦିନକୁ ପ୍ରତି ବ୍ୟକ୍ତି ୩ ଲିଟର) ଏବଂ ଶୁଖିଲା ଖାଦ୍ୟ।',
      'ଟର୍ଚ୍ଚ, ଅତିରିକ୍ତ ବ୍ୟାଟେରୀ, ପାୱାର ବ୍ୟାଙ୍କ ଏବଂ ହୁଇସିଲ୍।',
      'ପ୍ରାଥମିକ ଚିକିତ୍ସା କିଟ୍, ନିୟମିତ ଔଷଧ, ORS ପ୍ୟାକେଟ୍।',
      'ଜରୁରୀ କାଗଜପତ୍ର ଜଳନିରୋଧୀ ପଲିଥିନରେ ଏବଂ କିଛି ନଗଦ ଟଙ୍କା।',
    ],
    keywords: ['kit', 'bag', 'pack', 'medicine', 'food', 'କିଟ୍', 'ବ୍ୟାଗ', 'ଔଷଧ'],
    quickActions: ['shelters'],
  },
  {
    id: 'evacuation-prep',
    category: 'evacuation',
    titleEn: 'Evacuation Preparedness',
    titleOr: 'ସ୍ଥାନାନ୍ତର ପ୍ରସ୍ତୁତି',
    summaryEn: 'Safe steps when authorities advise moving to a shelter.',
    summaryOr: 'ପ୍ରଶାସନ ଆଶ୍ରୟସ୍ଥଳୀକୁ ଯିବାକୁ କହିଲେ ନେବାକୁ ଥିବା ପଦକ୍ଷେପ।',
    stepsEn: [
      'Leave early when evacuation orders are issued—do not wait for roads to flood.',
      'Switch off main electrical breaker and close gas cylinder regulator.',
      'Help elderly persons, children, pregnant women, and persons with disabilities first.',
      'Use the Emergency Map or Shelter Finder to locate the nearest designated shelter.',
    ],
    stepsOr: [
      'ସ୍ଥାନାନ୍ତର ନିର୍ଦ୍ଦେଶ ଆସିଲେ ଶୀଘ୍ର ବାହାରନ୍ତୁ — ରାସ୍ତା ବୁଡ଼ିବା ଯାଏଁ ଅପେକ୍ଷା କରନ୍ତୁ ନାହିଁ।',
      'ମୁଖ୍ୟ ବିଦ୍ୟୁତ୍ ସୁଇଚ୍ ଏବଂ ଗ୍ୟାସ୍ ରେଗୁଲେଟର ବନ୍ଦ କରନ୍ତୁ।',
      'ବୟସ୍କ, ଶିଶୁ, ଗର୍ଭବତୀ ମହିଳା ଓ ଦିବ୍ୟାଙ୍ଗଙ୍କୁ ପ୍ରଥମେ ସାହାଯ୍ୟ କରନ୍ତୁ।',
      'ନିକଟସ୍ଥ ଆଶ୍ରୟସ୍ଥଳୀ ଦେଖିବାକୁ ଏମରଜେନ୍ସି ମ୍ୟାପ୍ କିମ୍ବା ସେଲ୍ଟର ଫାଇଣ୍ଡର ବ୍ୟବହାର କରନ୍ତୁ।',
    ],
    keywords: ['evacuate', 'evacuation', 'leave', 'move', 'ସ୍ଥାନାନ୍ତର', 'ବାହାରିବା'],
    quickActions: ['shelters', 'emergency_map'],
  },
  {
    id: 'shelter-guidance',
    category: 'shelter',
    titleEn: 'Shelter Guidance',
    titleOr: 'ଆଶ୍ରୟସ୍ଥଳୀ ମାର୍ଗଦର୍ଶିକା',
    summaryEn: 'Finding and staying safe at cyclone & relief shelters.',
    summaryOr: 'ବାତ୍ୟା ଓ ରିଲିଫ୍ ଆଶ୍ରୟସ୍ଥଳୀ ଖୋଜିବା ଏବଂ ସୁରକ୍ଷିତ ରହିବା।',
    stepsEn: [
      'Open Shelters or Emergency Map to view cached shelter locations even offline.',
      'Carry your emergency kit, medicines, and warm clothing.',
      'Register your family members with the shelter coordinator upon arrival.',
      'Follow hygiene, drinking water, and safety instructions at the shelter.',
    ],
    stepsOr: [
      'ଅଫଲାଇନ୍‌ରେ ମଧ୍ୟ ସେଭ୍ ହୋଇଥିବା ଆଶ୍ରୟସ୍ଥଳୀ ଦେଖିବାକୁ Shelters କିମ୍ବା Map ଖୋଲନ୍ତୁ।',
      'ନିଜର ଜରୁରୀ କିଟ୍, ଔଷଧ ଓ ଶୀତବସ୍ତ୍ର ସାଙ୍ଗରେ ନିଅନ୍ତୁ।',
      'ଆଶ୍ରୟସ୍ଥଳୀରେ ପହଞ୍ଚିଲେ ପରିବାର ସଦସ୍ୟଙ୍କ ନାମ ପଞ୍ଜୀକରଣ କରନ୍ତୁ।',
      'ସେଠାରେ ସ୍ୱଚ୍ଛତା ଓ ସୁରକ୍ଷା ନିୟମ ପାଳନ କରନ୍ତୁ।',
    ],
    keywords: ['shelter', 'camp', 'stay', 'cyclone shelter', 'ଆଶ୍ରୟ', 'ଶିବିର'],
    quickActions: ['shelters', 'emergency_map'],
  },
  {
    id: 'post-disaster',
    category: 'post_disaster',
    titleEn: 'Post-Disaster Safety',
    titleOr: 'ବିପର୍ଯ୍ୟୟ ପରବର୍ତ୍ତୀ ସୁରକ୍ଷା',
    summaryEn: 'Precautions after a cyclone or flood recedes.',
    summaryOr: 'ବାତ୍ୟା କିମ୍ବା ବନ୍ୟା କମିବା ପରେ ନେବାକୁ ଥିବା ସତର୍କତା।',
    stepsEn: [
      'Watch out for broken electric wires, damaged structures, and snakes.',
      'Do not enter flooded buildings until structural safety is checked.',
      'Document property damage with photos once safe, and submit a report when online.',
      'Seek medical help immediately for injuries or waterborne illness symptoms.',
    ],
    stepsOr: [
      'ଛିଣ୍ଡିଥିବା ବିଦ୍ୟୁତ୍ ତାର, ଭଙ୍ଗା ଘର ଏବଂ ସାପଠାରୁ ସତର୍କ ରୁହନ୍ତୁ।',
      'ଘରର ସୁରକ୍ଷା ଯାଞ୍ଚ ନକରି ବୁଡ଼ିଥିବା ଘରେ ପ୍ରବେଶ କରନ୍ତୁ ନାହିଁ।',
      'ସୁରକ୍ଷିତ ହେଲେ କ୍ଷତିର ଫଟୋ ଉଠାନ୍ତୁ ଏବଂ ଇଣ୍ଟରନେଟ୍ ଆସିଲେ ରିପୋର୍ଟ ପଠାନ୍ତୁ।',
      'ଆଘାତ କିମ୍ବା ଅସୁସ୍ଥତା ହେଲେ ତୁରନ୍ତ ଡାକ୍ତରୀ ସାହାଯ୍ୟ ନିଅନ୍ତୁ।',
    ],
    keywords: ['after', 'post', 'damage', 'recovery', 'wire', 'pole', 'ପରେ', 'କ୍ଷତି', 'ପୁନରୁଦ୍ଧାର'],
    quickActions: ['report_damage', 'need_assistance'],
  },
  {
    id: 'app-help',
    category: 'app_help',
    titleEn: 'App Feature Help',
    titleOr: 'ଆପ୍ ବ୍ୟବହାର ସହାୟତା',
    summaryEn: 'How to use Odisha Disaster Connect in Guest & Offline mode.',
    summaryOr: 'ଅତିଥି ଏବଂ ଅଫଲାଇନ୍ ମୋଡ୍‌ରେ ଆପ୍ ବ୍ୟବହାର କରିବାର ଉପାୟ।',
    stepsEn: [
      'Emergency Report works without login and saves offline reports as Pending Sync.',
      'Cached Shelters, Safety Guides, and the Offline Demo Map remain accessible without internet.',
      'Tap the Speak button on form fields to use Odia or English voice-to-text.',
      'When internet returns, queued reports sync automatically or via Sync Now.',
    ],
    stepsOr: [
      'ଜରୁରୀ ରିପୋର୍ଟ ଲଗଇନ୍ ବିନା କାମ କରେ ଏବଂ ଅଫଲାଇନ୍‌ରେ Pending Sync ଭାବେ ସେଭ୍ ହୁଏ।',
      'ସେଭ୍ ହୋଇଥିବା ଆଶ୍ରୟସ୍ଥଳୀ, ସୁରକ୍ଷା ଗାଇଡ୍ ଓ ଅଫଲାଇନ୍ ଡେମୋ ମ୍ୟାପ୍ ଇଣ୍ଟରନେଟ୍ ବିନା ଦେଖିହେବ।',
      'ଫର୍ମରେ ଓଡ଼ିଆ କିମ୍ବା ଇଂରାଜୀ ଭଏସ୍-ଟୁ-ଟେକ୍ସଟ୍ ପାଇଁ Speak ବଟନ୍ ବ୍ୟବହାର କରନ୍ତୁ।',
      'ଇଣ୍ଟରନେଟ୍ ଆସିଲେ ଅପେକ୍ଷାରତ ରିପୋର୍ଟ ସ୍ୱୟଂଚାଳିତ ଭାବେ କିମ୍ବା Sync Now ଦ୍ୱାରା ପଠାଯିବ।',
    ],
    keywords: ['app', 'help', 'offline', 'sync', 'voice', 'report', 'ଆପ୍', 'ସାହାଯ୍ୟ', 'ଅଫଲାଇନ୍'],
    quickActions: ['report_damage', 'shelters', 'emergency_map'],
  },
];

export function searchOfflineGuidance(
  query: string,
  language: Language
): OfflineGuidanceTopic[] {
  const q = query.trim().toLowerCase();
  if (!q) return OFFLINE_AI_TOPICS;

  const matched = OFFLINE_AI_TOPICS.filter((topic) => {
    const hay = [
      topic.titleEn,
      topic.titleOr,
      topic.summaryEn,
      topic.summaryOr,
      ...topic.stepsEn,
      ...topic.stepsOr,
      ...topic.keywords,
    ]
      .join(' ')
      .toLowerCase();
    return q.split(/\s+/).some((word) => word.length > 1 && hay.includes(word));
  });

  if (matched.length > 0) return matched;
  // If no exact match, return top general preparedness & app help
  return language === 'or'
    ? OFFLINE_AI_TOPICS.slice(0, 3)
    : OFFLINE_AI_TOPICS.slice(0, 3);
}

export function formatOfflineTopicReply(
  topic: OfflineGuidanceTopic,
  language: Language
): string {
  const title = language === 'or' ? topic.titleOr : topic.titleEn;
  const steps = language === 'or' ? topic.stepsOr : topic.stepsEn;
  return `${title}\n\n${steps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')}`;
}
