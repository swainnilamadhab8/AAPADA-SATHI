import type { Language } from '../i18n/types';

export interface FieldGuidanceEntry {
  en: string;
  or: string;
  exampleEn?: string;
  exampleOr?: string;
}

const RULES: Array<{ test: RegExp; guidance: FieldGuidanceEntry }> = [
  {
    test: /upload|photo|image|ଫଟୋ|ଛବି/i,
    guidance: {
      en: 'Attach or take a photo of the incident here.',
      or: 'ଘଟଣାର ଫଟୋ ଏଠାରେ ଯୋଡ଼ନ୍ତୁ।',
    },
  },
  {
    test: /village|locality|ଗ୍ରାମ|ଗାଁ|ଅଞ୍ଚଳ/i,
    guidance: {
      en: 'Please enter your village or locality name here.',
      or: 'ଏଠାରେ ଆପଣଙ୍କ ଗାଁର ନାମ କହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।',
      exampleEn: 'For example: Konark Ward 2',
      exampleOr: 'ଉଦାହରଣ: କୋଣାର୍କ ୱାର୍ଡ ୨',
    },
  },
  {
    test: /panchayat|ପଞ୍ଚାୟତ/i,
    guidance: {
      en: 'Please enter your Gram Panchayat name here.',
      or: 'ଏଠାରେ ଆପଣଙ୍କ ଗ୍ରାମ ପଞ୍ଚାୟତର ନାମ ଲେଖନ୍ତୁ।',
    },
  },
  {
    test: /block|ବ୍ଲକ୍/i,
    guidance: {
      en: 'Please enter or select your block name here.',
      or: 'ଏଠାରେ ଆପଣଙ୍କ ବ୍ଲକ୍‌ର ନାମ ଲେଖନ୍ତୁ କିମ୍ବା ବାଛନ୍ତୁ।',
    },
  },
  {
    test: /district|ଜିଲ୍ଲା/i,
    guidance: {
      en: 'Please select or enter your district name.',
      or: 'ଏଠାରେ ଆପଣଙ୍କ ଜିଲ୍ଲାର ନାମ ବାଛନ୍ତୁ।',
      exampleEn: 'For example: Puri, Cuttack, Khordha',
      exampleOr: 'ଉଦାହରଣ: ପୁରୀ, କଟକ, ଖୋର୍ଦ୍ଧା',
    },
  },
  {
    test: /pin\s*code|pincode|ପିନ|ପିନ୍/i,
    guidance: {
      en: 'Enter your 6-digit postal PIN code.',
      or: 'ଏଠାରେ ଆପଣଙ୍କ ୬ ଅଙ୍କ ବିଶିଷ୍ଟ ପିନ୍ କୋଡ୍ ଲେଖନ୍ତୁ।',
      exampleEn: 'For example: 752111',
      exampleOr: 'ଉଦାହରଣ: ୭୫୨୧୧୧',
    },
  },
  {
    test: /address|where|location|ଠିକଣା|ସ୍ଥାନ/i,
    guidance: {
      en: 'Enter the address, landmark, or place where help or inspection is needed.',
      or: 'ଯେଉଁ ସ୍ଥାନରେ ସାହାଯ୍ୟ କିମ୍ବା ଯାଞ୍ଚ ଆବଶ୍ୟକ, ସେହି ଠିକଣା ବା ନିକଟସ୍ଥ ଚିହ୍ନ ଲେଖନ୍ତୁ।',
    },
  },
  {
    test: /aadhaar|ଆଧାର/i,
    guidance: {
      en: 'Enter your 12-digit Aadhaar number here, if required for this form.',
      or: 'ଏଠାରେ ଆପଣଙ୍କ ୧୨ ଅଙ୍କ ଆଧାର ନମ୍ବର ଦିଅନ୍ତୁ, ଯଦି ଏହି ଫର୍ମରେ ଆବଶ୍ୟକ ଅଛି।',
    },
  },
  {
    test: /mobile|phone|contact|ମୋବାଇଲ|ଫୋନ୍|ଯୋଗାଯୋଗ/i,
    guidance: {
      en: 'Please enter a 10-digit mobile number where you can be reached.',
      or: 'ଏଠାରେ ଆପଣଙ୍କ ୧୦ ଅଙ୍କ ମୋବାଇଲ ନମ୍ବର ଲେଖନ୍ତୁ, ଯେଉଁଥିରେ ଯୋଗାଯୋଗ କରାଯାଇପାରିବ।',
    },
  },
  {
    test: /password|passcode|ପାସୱାର୍ଡ/i,
    guidance: {
      en: 'Enter a secure password for your account. Keep it private.',
      or: 'ଆପଣଙ୍କ ଖାତା ପାଇଁ ଏକ ସୁରକ୍ଷିତ ପାସୱାର୍ଡ ଲେଖନ୍ତୁ। ଏହାକୁ କାହାକୁ କୁହନ୍ତୁ ନାହିଁ।',
    },
  },
  {
    test: /otp|ଓଟିପି/i,
    guidance: {
      en: 'Enter the 6-digit verification code sent to you.',
      or: 'ଆପଣଙ୍କୁ ପଠାଯାଇଥିବା ୬ ଅଙ୍କ ଭେରିଫିକେସନ୍ କୋଡ୍ ଏଠାରେ ଲେଖନ୍ତୁ।',
    },
  },
  {
    test: /email|ଇମେଲ୍/i,
    guidance: {
      en: 'Enter your email address if you have one.',
      or: 'ଯଦି ଆପଣଙ୍କର ଇମେଲ୍ ଅଛି, ଏଠାରେ ଲେଖନ୍ତୁ।',
    },
  },
  {
    test: /full\s*name|name|ନାମ/i,
    guidance: {
      en: 'Please enter the full name clearly.',
      or: 'ଏଠାରେ ପୂରା ନାମ ସ୍ପଷ୍ଟ ଭାବେ ଲେଖନ୍ତୁ।',
    },
  },
  {
    test: /category|damage\s*type|ପ୍ରକାର/i,
    guidance: {
      en: 'Select the category that best describes the issue or damage.',
      or: 'ସମସ୍ୟା କିମ୍ବା କ୍ଷତିର ସଠିକ୍ ପ୍ରକାର ଏଠାରୁ ବାଛନ୍ତୁ।',
    },
  },
  {
    test: /what happened|damage|description|circumstances|details|note|feedback|ବିବରଣୀ|କଣ ଘଟିଲା|କ୍ଷତି|ଟିପ୍ପଣୀ/i,
    guidance: {
      en: 'Describe what happened in your own words. You can also tap Speak to dictate.',
      or: 'ଆପଣଙ୍କ ଘର କିମ୍ବା ଅଞ୍ଚଳରେ କଣ ଘଟିଛି, ଏଠାରେ କହନ୍ତୁ କିମ୍ବା ଲେଖନ୍ତୁ।',
    },
  },
  {
    test: /skill|ଦକ୍ଷତା/i,
    guidance: {
      en: 'List any skills you can help with, such as first aid, cooking, or local coordination.',
      or: 'ଆପଣ ଯେଉଁ କାମରେ ସାହାଯ୍ୟ କରିପାରିବେ, ଯଥା ପ୍ରାଥମିକ ଚିକିତ୍ସା ବା ଖାଦ୍ୟ ବଣ୍ଟନ, ଏଠାରେ ଲେଖନ୍ତୁ।',
    },
  },
  {
    test: /search|ଖୋଜ/i,
    guidance: {
      en: 'Type or speak keywords to search this list.',
      or: 'ଏହି ତାଲିକାରୁ ଖୋଜିବା ପାଇଁ ଏଠାରେ ଲେଖନ୍ତୁ କିମ୍ବା କୁହନ୍ତୁ।',
    },
  },
];

export function resolveFieldGuidance(
  label: string,
  language: Language,
  overrides?: {
    en?: string;
    or?: string;
    exampleEn?: string;
    exampleOr?: string;
  }
): { text: string; isOdia: boolean } {
  const matched = RULES.find((r) => r.test.test(label))?.guidance;

  if (language === 'or') {
    const base =
      overrides?.or ||
      matched?.or ||
      `ଏଠାରେ "${label}" ସମ୍ପର୍କିତ ସୂଚନା ପୂରଣ କରନ୍ତୁ।`;
    const ex = overrides?.exampleOr || matched?.exampleOr;
    return { text: ex ? `${base} ${ex}` : base, isOdia: true };
  }

  const base =
    overrides?.en ||
    matched?.en ||
    `Please enter or select ${label} here.`;
  const ex = overrides?.exampleEn || matched?.exampleEn;
  return { text: ex ? `${base} ${ex}` : base, isOdia: false };
}
