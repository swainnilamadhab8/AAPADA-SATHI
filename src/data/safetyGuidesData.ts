export type GuideCategoryId =
  | 'cyclone'
  | 'flood'
  | 'before'
  | 'during'
  | 'after'
  | 'evacuation'
  | 'family'
  | 'supplies'
  | 'hygiene'
  | 'recovery';

export type DisasterPhase = 'before' | 'during' | 'after';
export type DisasterType = 'cyclone' | 'flood' | 'general';

export interface BilingualText {
  en: string;
  or: string;
}

export interface SafetyGuide {
  id: GuideCategoryId;
  phase: DisasterPhase;
  disasterType: DisasterType;
  readMinutes: number;
  title: BilingualText;
  shortDesc: BilingualText;
  intro: BilingualText;
  steps: BilingualText[];
  dos: BilingualText[];
  donts: BilingualText[];
  reminder: BilingualText;
  relatedIds: GuideCategoryId[];
}

export interface ChecklistItem {
  id: string;
  label: BilingualText;
}

export const GUIDES_CACHE_VERSION = 'v1.0';

export const PREPAREDNESS_CHECKLIST: ChecklistItem[] = [
  {
    id: 'chk_contact',
    label: {
      en: 'Family members know how to contact each other.',
      or: 'ପରିବାର ସଦସ୍ୟମାନେ ପରସ୍ପର ସହ କିପରି ଯୋଗାଯୋଗ କରିବେ ଜାଣନ୍ତି।',
    },
  },
  {
    id: 'chk_emergency_numbers',
    label: {
      en: 'Emergency phone numbers (such as 112) are saved and written on paper.',
      or: 'ଜରୁରୀକାଳୀନ ନମ୍ବର (ଯଥା 112) ଫୋନ୍ ଓ କାଗଜରେ ଲେଖା ଅଛି।',
    },
  },
  {
    id: 'chk_documents',
    label: {
      en: 'Important documents are kept together in a waterproof bag.',
      or: 'ଗୁରୁତ୍ୱପୂର୍ଣ୍ଣ କାଗଜପତ୍ର ଏକ ଜଳନିରୋଧୀ ବ୍ୟାଗରେ ସୁରକ୍ଷିତ ଅଛି।',
    },
  },
  {
    id: 'chk_supplies',
    label: {
      en: 'Drinking water, dry food, torch, and batteries are ready.',
      or: 'ପିଇବା ପାଣି, ଶୁଖିଲା ଖାଦ୍ୟ, ଟର୍ଚ୍ଚ ଏବଂ ବ୍ୟାଟେରୀ ପ୍ରସ୍ତୁତ ଅଛି।',
    },
  },
  {
    id: 'chk_medicines',
    label: {
      en: 'Regular medicines and basic first-aid items are packed.',
      or: 'ନିୟମିତ ଔଷଧ ଏବଂ ପ୍ରାଥମିକ ଚିକିତ୍ସା ସାମଗ୍ରୀ ସଜାଡ଼ି ରଖାଯାଇଛି।',
    },
  },
  {
    id: 'chk_official_info',
    label: {
      en: 'Family members know where to check official warnings.',
      or: 'ସରକାରୀ ସତର୍କତା କେଉଁଠାରୁ ଦେଖିବେ ପରିବାର ସଦସ୍ୟ ଜାଣନ୍ତି।',
    },
  },
  {
    id: 'chk_plan',
    label: {
      en: 'Everyone at home understands the family meeting plan.',
      or: 'ଘରର ସମସ୍ତେ ପରିବାର ମିଳନ ଯୋଜନା ବୁଝିଛନ୍ତି।',
    },
  },
];

export const SAFETY_GUIDES: SafetyGuide[] = [
  {
    id: 'cyclone',
    phase: 'during',
    disasterType: 'cyclone',
    readMinutes: 2,
    title: { en: 'Cyclone Preparedness', or: 'ବାତ୍ୟା ପ୍ରସ୍ତୁତି' },
    shortDesc: {
      en: 'Simple steps before and during strong cyclone winds.',
      or: 'ପ୍ରବଳ ବାତ୍ୟା ପବନ ପୂର୍ବରୁ ଓ ସମୟରେ ସରଳ ସୁରକ୍ଷା ପଦକ୍ଷେପ।',
    },
    intro: {
      en: 'Strong winds and heavy rain can damage homes and power lines. Stay calm and follow official advisories.',
      or: 'ପ୍ରବଳ ପବନ ଏବଂ ବର୍ଷା ଘର ଓ ବିଦ୍ୟୁତ୍ ତାରକୁ କ୍ଷତି କରିପାରେ। ଶାନ୍ତ ରୁହନ୍ତୁ ଏବଂ ସରକାରୀ ପରାମର୍ଶ ମାନନ୍ତୁ।',
    },
    steps: [
      {
        en: 'Keep phones charged and store clean drinking water.',
        or: 'ଫୋନ୍ ଚାର୍ଜ ରଖନ୍ତୁ ଏବଂ ସଫା ପିଇବା ପାଣି ସଞ୍ଚୟ କରନ୍ତୁ।',
      },
      {
        en: 'Stay indoors away from windows and glass doors.',
        or: 'ଝରକା ଏବଂ କାଚ କବାଟଠାରୁ ଦୂରରେ ଘର ଭିତରେ ରୁହନ୍ତୁ।',
      },
      {
        en: 'If your home is unsafe, move to a cyclone shelter early when advised.',
        or: 'ଯଦି ଘର ଅସୁରକ୍ଷିତ, ପରାମର୍ଶ ମିଳିଲେ ଶୀଘ୍ର ବାତ୍ୟା ଆଶ୍ରୟସ୍ଥଳୀକୁ ଯାଆନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Listen to official weather updates.', or: 'ସରକାରୀ ପାଣିପାଗ ସୂଚନା ଶୁଣନ୍ତୁ।' },
      { en: 'Keep a torch and emergency kit nearby.', or: 'ଟର୍ଚ୍ଚ ଏବଂ ଜରୁରୀ କିଟ୍ ପାଖରେ ରଖନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not go outside during the calm eye of a cyclone.', or: 'ବାତ୍ୟା ମଝିରେ ପବନ କମିଲେ ବାହାରକୁ ଯାଆନ୍ତୁ ନାହିଁ।' },
      { en: 'Do not believe or share unverified rumors.', or: 'ଅଯାଞ୍ଚିତ ଗୁଜବ ବିଶ୍ୱାସ କିମ୍ବା ସେୟାର୍ କରନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Always follow instructions from local authorities and official alerts.',
      or: 'ସର୍ବଦା ସ୍ଥାନୀୟ ପ୍ରଶାସନ ଏବଂ ସରକାରୀ ସତର୍କତାର ନିର୍ଦ୍ଦେଶ ମାନନ୍ତୁ।',
    },
    relatedIds: ['evacuation', 'supplies'],
  },
  {
    id: 'flood',
    phase: 'during',
    disasterType: 'flood',
    readMinutes: 2,
    title: { en: 'Flood Safety', or: 'ବନ୍ୟା ସୁରକ୍ଷା' },
    shortDesc: {
      en: 'How to stay safe when water levels rise.',
      or: 'ପାଣି ବଢ଼ିବା ସମୟରେ କିପରି ସୁରକ୍ଷିତ ରହିବେ।',
    },
    intro: {
      en: 'Floodwater can rise quickly and hide open drains or fallen wires. Keep your family on higher ground.',
      or: 'ବନ୍ୟା ପାଣି ଶୀଘ୍ର ବଢ଼ିପାରେ ଏବଂ ଖୋଲା ନାଳ କିମ୍ବା ତାର ଲୁଚାଇ ଦେଇପାରେ। ଉଚ୍ଚ ସ୍ଥାନରେ ରୁହନ୍ତୁ।',
    },
    steps: [
      {
        en: 'Turn off main electricity and gas if water enters your home.',
        or: 'ଘରେ ପାଣି ପଶିଲେ ମୁଖ୍ୟ ବିଦ୍ୟୁତ୍ ଏବଂ ଗ୍ୟାସ୍ ବନ୍ଦ କରନ୍ତୁ।',
      },
      {
        en: 'Move children, elderly, and essential items to higher ground.',
        or: 'ଶିଶୁ, ବୟସ୍କ ଏବଂ ଜରୁରୀ ସାମଗ୍ରୀକୁ ଉଚ୍ଚ ସ୍ଥାନକୁ ନିଅନ୍ତୁ।',
      },
      {
        en: 'Use only boiled or treated water for drinking.',
        or: 'ପିଇବା ପାଇଁ କେବଳ ଫୁଟା କିମ୍ବା ବିଶୁଦ୍ଧ ପାଣି ବ୍ୟବହାର କରନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Move early when officials advise evacuation.', or: 'ଅଧିକାରୀ ପରାମର୍ଶ ଦେଲେ ଶୀଘ୍ର ସ୍ଥାନାନ୍ତର ହୁଅନ୍ତୁ।' },
      { en: 'Keep footwear on when walking in wet areas.', or: 'ଓଦା ସ୍ଥାନରେ ଚାଲିବା ସମୟରେ ଜୋତା ପିନ୍ଧନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Never walk or drive through fast-moving floodwater.', or: 'ପ୍ରବାହିତ ବନ୍ୟା ପାଣିରେ କେବେବି ଚାଲନ୍ତୁ କିମ୍ବା ଗାଡ଼ି ଚଳାନ୍ତୁ ନାହିଁ।' },
      { en: 'Do not touch wet electrical switches or poles.', or: 'ଓଦା ବିଦ୍ୟୁତ୍ ସୁଇଚ୍ କିମ୍ବା ଖୁଣ୍ଟ ଛୁଅନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Call 112 in immediate life-threatening flood emergencies.',
      or: 'ତୁରନ୍ତ ଜୀବନ ପ୍ରତି ବିପଦ ଥିଲେ 112 କୁ କଲ୍ କରନ୍ତୁ।',
    },
    relatedIds: ['hygiene', 'evacuation'],
  },
  {
    id: 'before',
    phase: 'before',
    disasterType: 'general',
    readMinutes: 2,
    title: { en: 'Before a Disaster', or: 'ବିପର୍ଯ୍ୟୟ ପୂର୍ବରୁ' },
    shortDesc: {
      en: 'Prepare your home, documents, and family plan early.',
      or: 'ଘର, କାଗଜପତ୍ର ଏବଂ ପରିବାର ଯୋଜନା ଆଗୁଆ ପ୍ରସ୍ତୁତ ରଖନ୍ତୁ।',
    },
    intro: {
      en: 'Early preparation reduces panic when a warning is issued.',
      or: 'ସତର୍କତା ଜାରି ହେଲେ ଆଗୁଆ ପ୍ରସ୍ତୁତି ଭୟ ଓ ଅସୁବିଧା କମାଏ।',
    },
    steps: [
      {
        en: 'Save important family and emergency numbers on paper.',
        or: 'ପରିବାର ଏବଂ ଜରୁରୀକାଳୀନ ନମ୍ବର କାଗଜରେ ଲେଖି ରଖନ୍ତୁ।',
      },
      {
        en: 'Store Aadhaar, ration card, and medical papers in a waterproof pouch.',
        or: 'ଆଧାର, ରାସନ୍ କାର୍ଡ ଏବଂ ଡାକ୍ତରୀ କାଗଜ ଜଳନିରୋଧୀ ବ୍ୟାଗରେ ରଖନ୍ତୁ।',
      },
      {
        en: 'Check loose roof sheets and trim weak branches near the house.',
        or: 'ଘରର ଢିଲା ଛାତ ଯାଞ୍ଚ କରନ୍ତୁ ଏବଂ ପାଖରେ ଥିବା ଦୁର୍ବଳ ଡାଳ କାଟି ଦିଅନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Check official alerts regularly during cyclone season.', or: 'ବାତ୍ୟା ଋତୁରେ ନିୟମିତ ସରକାରୀ ସତର୍କତା ଦେଖନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not wait until the last hour to pack supplies.', or: 'ସାମଗ୍ରୀ ସଜାଡ଼ିବା ପାଇଁ ଶେଷ ସମୟ ପର୍ଯ୍ୟନ୍ତ ଅପେକ୍ଷା କରନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Review your preparedness checklist with all family members.',
      or: 'ପରିବାରର ସମସ୍ତଙ୍କ ସହ ପ୍ରସ୍ତୁତି ତାଲିକା ଯାଞ୍ଚ କରନ୍ତୁ।',
    },
    relatedIds: ['family', 'supplies'],
  },
  {
    id: 'during',
    phase: 'during',
    disasterType: 'general',
    readMinutes: 2,
    title: { en: 'During a Disaster', or: 'ବିପର୍ଯ୍ୟୟ ସମୟରେ' },
    shortDesc: {
      en: 'Stay calm, protect your family, and follow official updates.',
      or: 'ଶାନ୍ତ ରୁହନ୍ତୁ, ପରିବାରକୁ ସୁରକ୍ଷିତ ରଖନ୍ତୁ ଏବଂ ସରକାରୀ ସୂଚନା ମାନନ୍ତୁ।',
    },
    intro: {
      en: 'Your main priority during a cyclone or flood is personal safety.',
      or: 'ବାତ୍ୟା କିମ୍ବା ବନ୍ୟା ସମୟରେ ନିଜ ଏବଂ ପରିବାରର ସୁରକ୍ଷା ସବୁଠୁ ଗୁରୁତ୍ୱପୂର୍ଣ୍ଣ।',
    },
    steps: [
      {
        en: 'Stay in a safe room or official shelter until danger passes.',
        or: 'ବିପଦ ଟଳିବା ପର୍ଯ୍ୟନ୍ତ ସୁରକ୍ଷିତ କୋଠରୀ କିମ୍ବା ଆଶ୍ରୟସ୍ଥଳୀରେ ରୁହନ୍ତୁ।',
      },
      {
        en: 'Save phone battery for emergency calls and official alerts.',
        or: 'ଜରୁରୀ କଲ୍ ଏବଂ ସତର୍କତା ପାଇଁ ଫୋନ୍ ବ୍ୟାଟେରୀ ସଞ୍ଚୟ କରନ୍ତୁ।',
      },
      {
        en: 'Keep elderly members and children close and warm.',
        or: 'ବୟସ୍କ ଏବଂ ଶିଶୁମାନଙ୍କୁ ପାଖରେ ଏବଂ ସୁରକ୍ଷିତ ରଖନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Follow verified local authority announcements.', or: 'ଯାଞ୍ଚିତ ସ୍ଥାନୀୟ ପ୍ରଶାସନର ଘୋଷଣା ମାନନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not step out to check damage while winds or water are high.', or: 'ପ୍ରବଳ ପବନ କିମ୍ବା ପାଣି ସମୟରେ ବାହାରକୁ ଯାଆନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Use Need Assistance in this app or call 112 if someone is in danger.',
      or: 'କେହି ବିପଦରେ ଥିଲେ ଆପ୍‌ରେ "ସାହାଯ୍ୟ ଦରକାର" ବ୍ୟବହାର କରନ୍ତୁ କିମ୍ବା 112 କୁ କଲ୍ କରନ୍ତୁ।',
    },
    relatedIds: ['cyclone', 'flood'],
  },
  {
    id: 'after',
    phase: 'after',
    disasterType: 'general',
    readMinutes: 2,
    title: { en: 'After a Disaster', or: 'ବିପର୍ଯ୍ୟୟ ପରେ' },
    shortDesc: {
      en: 'Return home safely only when officially advised.',
      or: 'ସରକାରୀ ପରାମର୍ଶ ମିଳିଲେ ହିଁ ସୁରକ୍ଷିତ ଭାବେ ଘରକୁ ଫେରନ୍ତୁ।',
    },
    intro: {
      en: 'Hidden hazards like fallen electric poles and contaminated water remain after storms.',
      or: 'ଝଡ଼ ପରେ ପଡ଼ିଥିବା ବିଦ୍ୟୁତ୍ ଖୁଣ୍ଟ ଏବଂ ଦୂଷିତ ପାଣି ଭଳି ବିପଦ ରହିଥାଏ।',
    },
    steps: [
      {
        en: 'Wait for official confirmation before leaving a shelter.',
        or: 'ଆଶ୍ରୟସ୍ଥଳୀ ଛାଡ଼ିବା ପୂର୍ବରୁ ସରକାରୀ ସୂଚନାକୁ ଅପେକ୍ଷା କରନ୍ତୁ।',
      },
      {
        en: 'Check for damaged walls, roofs, and fallen power lines from a distance.',
        or: 'ଦୂରରୁ ଭଙ୍ଗା କାନ୍ଥ, ଛାତ ଏବଂ ପଡ଼ିଥିବା ବିଦ୍ୟୁତ୍ ତାର ଦେଖି ସତର୍କ ରୁହନ୍ତୁ।',
      },
      {
        en: 'Report road blockages or fallen poles using Report Damage.',
        or: '"କ୍ଷୟକ୍ଷତି ରିପୋର୍ଟ" ମାଧ୍ୟମରେ ରାସ୍ତା ଅବରୋଧ କିମ୍ବା ଭଙ୍ଗା ଖୁଣ୍ଟ ଜଣାନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Drink only safe boiled or bottled water.', or: 'କେବଳ ଫୁଟା କିମ୍ବା ସୁରକ୍ଷିତ ପାଣି ପିଅନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not touch fallen wires or enter unstable buildings.', or: 'ପଡ଼ିଥିବା ତାର ଛୁଅନ୍ତୁ ନାହିଁ କିମ୍ବା ଅସୁରକ୍ଷିତ ଘରେ ପଶନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Check the Post-Cyclone Recovery Map for local hazard updates.',
      or: 'ସ୍ଥାନୀୟ ବିପଦ ସୂଚନା ପାଇଁ ପୁନରୁଦ୍ଧାର ମାନଚିତ୍ର ଦେଖନ୍ତୁ।',
    },
    relatedIds: ['recovery', 'hygiene'],
  },
  {
    id: 'evacuation',
    phase: 'before',
    disasterType: 'cyclone',
    readMinutes: 2,
    title: { en: 'Evacuation & Shelters', or: 'ସ୍ଥାନାନ୍ତର ଏବଂ ଆଶ୍ରୟସ୍ଥଳୀ' },
    shortDesc: {
      en: 'When to move to a shelter and what to carry.',
      or: 'କେତେବେଳେ ଆଶ୍ରୟସ୍ଥଳୀକୁ ଯିବେ ଏବଂ ସାଙ୍ଗରେ କଣ ନେବେ।',
    },
    intro: {
      en: 'Moving to a cyclone shelter early protects your family before roads flood.',
      or: 'ରାସ୍ତା ବୁଡ଼ିବା ପୂର୍ବରୁ ଆଶ୍ରୟସ୍ଥଳୀକୁ ଗଲେ ପରିବାର ସୁରକ୍ଷିତ ରହେ।',
    },
    steps: [
      {
        en: 'Use the Shelter Finder to locate nearby shelters.',
        or: 'ନିକଟତମ ଆଶ୍ରୟସ୍ଥଳୀ ଖୋଜିବାକୁ "ଆଶ୍ରୟସ୍ଥଳୀ ଖୋଜନ୍ତୁ" ବ୍ୟବହାର କରନ୍ତୁ।',
      },
      {
        en: 'Carry essential medicines, documents, water, and a torch.',
        or: 'ଜରୁରୀ ଔଷଧ, କାଗଜପତ୍ର, ପାଣି ଏବଂ ଟର୍ଚ୍ଚ ସାଙ୍ଗରେ ନିଅନ୍ତୁ।',
      },
      {
        en: 'Lock your house and turn off electricity before leaving.',
        or: 'ବାହାରିବା ପୂର୍ବରୁ ଘର ତାଲା ପକାନ୍ତୁ ଏବଂ ବିଦ୍ୟୁତ୍ ବନ୍ଦ କରନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Help elderly neighbors reach the shelter safely.', or: 'ବୟସ୍କ ପଡ଼ୋଶୀଙ୍କୁ ସୁରକ୍ଷିତ ଭାବେ ଆଶ୍ରୟସ୍ଥଳୀକୁ ଯିବାରେ ସାହାଯ୍ୟ କରନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not carry heavy unnecessary luggage.', or: 'ଅନାବଶ୍ୟକ ଭାରୀ ଜିନିଷ ସାଙ୍ଗରେ ନିଅନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Follow shelter staff instructions for everyone’s safety.',
      or: 'ସମସ୍ତଙ୍କ ସୁରକ୍ଷା ପାଇଁ ଆଶ୍ରୟସ୍ଥଳୀ କର୍ମଚାରୀଙ୍କ ନିର୍ଦ୍ଦେଶ ମାନନ୍ତୁ।',
    },
    relatedIds: ['cyclone', 'supplies'],
  },
  {
    id: 'family',
    phase: 'before',
    disasterType: 'general',
    readMinutes: 3,
    title: { en: 'Family Preparedness', or: 'ପରିବାର ପ୍ରସ୍ତୁତି' },
    shortDesc: {
      en: 'Support elderly, children, and family communication.',
      or: 'ବୟସ୍କ, ଶିଶୁ ଏବଂ ପରିବାର ଯୋଗାଯୋଗ ପାଇଁ ପ୍ରସ୍ତୁତି।',
    },
    intro: {
      en: 'A simple family plan helps everyone stay connected if phone networks fail.',
      or: 'ଫୋନ୍ ନେଟୱର୍କ ନଥିଲେ ମଧ୍ୟ ଏକ ସରଳ ପରିବାର ଯୋଜନା ସମସ୍ତଙ୍କୁ ଯୋଡ଼ି ରଖେ।',
    },
    steps: [
      {
        en: 'Agree on one safe meeting place near your village or ward.',
        or: 'ଆପଣଙ୍କ ଗ୍ରାମ କିମ୍ବା ୱାର୍ଡ ପାଖରେ ଏକ ସୁରକ୍ଷିତ ମିଳନ ସ୍ଥାନ ସ୍ଥିର କରନ୍ତୁ।',
      },
      {
        en: 'Write emergency contact numbers in every family member’s pocket.',
        or: 'ପ୍ରତ୍ୟେକ ପରିବାର ସଦସ୍ୟଙ୍କ ପାଖରେ ଜରୁରୀକାଳୀନ ନମ୍ବର ଲେଖି ରଖନ୍ତୁ।',
      },
      {
        en: 'Plan extra care for elderly members, infants, and people with disabilities.',
        or: 'ବୟସ୍କ, ଛୋଟ ଶିଶୁ ଏବଂ ଦିବ୍ୟାଙ୍ଗ ସଦସ୍ୟଙ୍କ ପାଇଁ ଅତିରିକ୍ତ ଯତ୍ନ ଯୋଜନା କରନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Keep spare glasses, hearing-aid batteries, and medicines ready.', or: 'ଅତିରିକ୍ତ ଚଷମା, ବ୍ୟାଟେରୀ ଏବଂ ନିୟମିତ ଔଷଧ ପ୍ରସ୍ତୁତ ରଖନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not leave children or elderly members alone during evacuation.', or: 'ସ୍ଥାନାନ୍ତର ସମୟରେ ଶିଶୁ କିମ୍ବା ବୟସ୍କଙ୍କୁ ଏକା ଛାଡ଼ନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Keep your family emergency contact updated in Profile (saved locally on your phone).',
      or: 'ଆପଣଙ୍କ ପ୍ରୋଫାଇଲ୍‌ରେ ଜରୁରୀକାଳୀନ ନମ୍ବର ସେଭ୍ ରଖନ୍ତୁ।',
    },
    relatedIds: ['before', 'supplies'],
  },
  {
    id: 'supplies',
    phase: 'before',
    disasterType: 'general',
    readMinutes: 2,
    title: { en: 'Essential Supplies', or: 'ଅତ୍ୟାବଶ୍ୟକ ସାମଗ୍ରୀ' },
    shortDesc: {
      en: 'Emergency kit items for 3 days of basic needs.',
      or: '୩ ଦିନର ମୌଳିକ ଆବଶ୍ୟକତା ପାଇଁ ଜରୁରୀ କିଟ୍ ସାମଗ୍ରୀ।',
    },
    intro: {
      en: 'Keep a grab-and-go emergency bag ready in an accessible place at home.',
      or: 'ଘରର ସହଜ ସ୍ଥାନରେ ଏକ ଜରୁରୀ ବ୍ୟାଗ୍ ପ୍ରସ୍ତୁତ ରଖନ୍ତୁ।',
    },
    steps: [
      {
        en: 'Pack drinking water and dry food (chuda, biscuits, ORS).',
        or: 'ପିଇବା ପାଣି ଏବଂ ଶୁଖିଲା ଖାଦ୍ୟ (ଚୁଡ଼ା, ବିସ୍କୁଟ, ORS) ରଖନ୍ତୁ।',
      },
      {
        en: 'Include a torch, extra batteries, power bank, and matches in a dry pouch.',
        or: 'ଟର୍ଚ୍ଚ, ବ୍ୟାଟେରୀ, ପାୱାର୍ ବ୍ୟାଙ୍କ ଏବଂ ଦିଆସିଲି ଶୁଖିଲା ବ୍ୟାଗରେ ରଖନ୍ତୁ।',
      },
      {
        en: 'Pack regular medicines, bandages, antiseptic, and soap.',
        or: 'ନିୟମିତ ଔଷଧ, ବ୍ୟାଣ୍ଡେଜ୍, ଆଣ୍ଟିସେପ୍ଟିକ୍ ଏବଂ ସାବୁନ ରଖନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Check expiry dates of medicines and food every 6 months.', or: 'ପ୍ରତି ୬ ମାସରେ ଔଷଧ ଏବଂ ଖାଦ୍ୟର ତାରିଖ ଯାଞ୍ଚ କରନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not pack perishable food that spoils quickly.', or: 'ଶୀଘ୍ର ଖରାପ ହେଉଥିବା ଖାଦ୍ୟ ପ୍ୟାକ୍ କରନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Keep infant food or special dietary items ready if needed.',
      or: 'ଆବଶ୍ୟକ ଥିଲେ ଶିଶୁ ଖାଦ୍ୟ କିମ୍ବା ସ୍ୱତନ୍ତ୍ର ଖାଦ୍ୟ ସଜାଡ଼ି ରଖନ୍ତୁ।',
    },
    relatedIds: ['before', 'evacuation'],
  },
  {
    id: 'hygiene',
    phase: 'after',
    disasterType: 'flood',
    readMinutes: 2,
    title: { en: 'Health & Hygiene', or: 'ସ୍ୱାସ୍ଥ୍ୟ ଏବଂ ପରିଚ୍ଛନ୍ନତା' },
    shortDesc: {
      en: 'Prevent waterborne illness after floods and cyclones.',
      or: 'ବନ୍ୟା ଏବଂ ବାତ୍ୟା ପରେ ଜଳବାହିତ ରୋଗରୁ ରକ୍ଷା ପାଆନ୍ତୁ।',
    },
    intro: {
      en: 'Clean water and handwashing prevent infections after heavy rains and flooding.',
      or: 'ପ୍ରବଳ ବର୍ଷା ଏବଂ ବନ୍ୟା ପରେ ସଫା ପାଣି ଏବଂ ହାତ ଧୋଇବା ରୋଗରୁ ରକ୍ଷା କରେ।',
    },
    steps: [
      {
        en: 'Boil drinking water or use chlorine tablets as advised by health workers.',
        or: 'ପିଇବା ପାଣି ଫୁଟାନ୍ତୁ କିମ୍ବା ସ୍ୱାସ୍ଥ୍ୟକର୍ମୀଙ୍କ ପରାମର୍ଶ ଅନୁସାରେ ବଟିକା ବ୍ୟବହାର କରନ୍ତୁ।',
      },
      {
        en: 'Wash hands with soap before eating and after using the toilet.',
        or: 'ଖାଇବା ପୂର୍ବରୁ ଏବଂ ଶୌଚାଳୟ ପରେ ସାବୁନରେ ହାତ ଧୁଅନ୍ତୁ।',
      },
      {
        en: 'Seek medical help early for fever, diarrhea, or skin infections.',
        or: 'ଜ୍ୱର, ଝାଡ଼ା କିମ୍ବା ଚର୍ମ ସଂକ୍ରମଣ ହେଲେ ଶୀଘ୍ର ଡାକ୍ତରଙ୍କ ସାହାଯ୍ୟ ନିଅନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Keep food covered away from flies and stagnant water.', or: 'ଖାଦ୍ୟକୁ ମାଛି ଏବଂ ଜମିଥିବା ପାଣିଠାରୁ ଢାଙ୍କି ରଖନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not drink floodwater or unboiled well water.', or: 'ବନ୍ୟା ପାଣି କିମ୍ବା ଅଫୁଟା କୂଅ ପାଣି ପିଅନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Use Shelter Issues to report water or sanitation problems at a shelter.',
      or: 'ଆଶ୍ରୟସ୍ଥଳୀରେ ପାଣି କିମ୍ବା ପରିମଳ ସମସ୍ୟା ଥିଲେ ଜଣାନ୍ତୁ।',
    },
    relatedIds: ['flood', 'after'],
  },
  {
    id: 'recovery',
    phase: 'after',
    disasterType: 'general',
    readMinutes: 2,
    title: { en: 'Safe Recovery', or: 'ସୁରକ୍ଷିତ ପୁନରୁଦ୍ଧାର' },
    shortDesc: {
      en: 'Identify hazards and get support after a disaster.',
      or: 'ବିପର୍ଯ୍ୟୟ ପରେ ବିପଦ ଚିହ୍ନଟ କରନ୍ତୁ ଏବଂ ସହାୟତା ପାଆନ୍ତୁ।',
    },
    intro: {
      en: 'Take care when cleaning up and documenting damage for official support.',
      or: 'ସଫା କରିବା ସମୟରେ ସତର୍କ ରୁହନ୍ତୁ ଏବଂ ସହାୟତା ପାଇଁ କ୍ଷୟକ୍ଷତି ରିପୋର୍ଟ କରନ୍ତୁ।',
    },
    steps: [
      {
        en: 'Photograph house or crop damage safely before clearing debris.',
        or: 'ଆବର୍ଜନା ସଫା କରିବା ପୂର୍ବରୁ ସୁରକ୍ଷିତ ଭାବେ କ୍ଷୟକ୍ଷତିର ଫଟୋ ଉଠାନ୍ତୁ।',
      },
      {
        en: 'Submit a Damage Report in the app and track its status in My Reports.',
        or: 'ଆପ୍‌ରେ କ୍ଷୟକ୍ଷତି ରିପୋର୍ଟ ଦାଖଲ କରନ୍ତୁ ଏବଂ "ମୋ ରିପୋର୍ଟ" ରେ ସ୍ଥିତି ଦେଖନ୍ତୁ।',
      },
      {
        en: 'Watch out for snakes, broken glass, and loose wires.',
        or: 'ସାପ, ଭଙ୍ଗା କାଚ ଏବଂ ଝୁଲୁଥିବା ତାର ପ୍ରତି ସତର୍କ ରୁହନ୍ତୁ।',
      },
    ],
    dos: [
      { en: 'Wear sturdy shoes and gloves if available while cleaning.', or: 'ସଫା କରିବା ସମୟରେ ମଜବୁତ ଜୋତା ପିନ୍ଧନ୍ତୁ।' },
    ],
    donts: [
      { en: 'Do not use wet electrical appliances until checked.', or: 'ଓଦା ବିଦ୍ୟୁତ୍ ଉପକରଣ ଯାଞ୍ଚ ନକରି ବ୍ୟବହାର କରନ୍ତୁ ନାହିଁ।' },
    ],
    reminder: {
      en: 'Stay updated through Disaster Alerts and verified local announcements.',
      or: 'ବିପର୍ଯ୍ୟୟ ସତର୍କତା ଏବଂ ସ୍ଥାନୀୟ ଘୋଷଣା ମାଧ୍ୟମରେ ଅପଡେଟ୍ ରୁହନ୍ତୁ।',
    },
    relatedIds: ['after', 'hygiene'],
  },
];
