import crypto from 'node:crypto';
import { assessAiImageAuthenticity } from './aiAuthenticityDetector.mjs';
import {
  assessEvidence,
  buildVerificationChecksSummary,
  compareReportLocation,
  computeImageHashes,
  detectDuplicateImage,
  extractPhotoExifMetadata,
} from './evidenceVerifier.mjs';

export const DEPARTMENT_ROUTING = {
  electric_pole: {
    code: 'DEPT-ENERGY',
    name: 'TPCODL / Energy & Power Restoration Wing',
    nameOr: 'TPCODL / ଶକ୍ତି ଓ ବିଦ୍ୟୁତ୍ ପୁନରୁଦ୍ଧାର ବିଭାଗ',
    slaHours: 4,
  },
  tree: {
    code: 'DEPT-FOREST-ODRAF',
    name: 'Odisha Forest Dept & ODRAF Tree Clearance Unit',
    nameOr: 'ଓଡ଼ିଶା ବନ ବିଭାଗ ଓ ODRAF ଗଛ ସଫା ଦଳ',
    slaHours: 6,
  },
  road: {
    code: 'DEPT-PWD-ROADS',
    name: 'PWD / Rural Works Road Clearance Division',
    nameOr: 'PWD / ଗ୍ରାମ୍ୟ ଉନ୍ନୟନ ରାସ୍ତା ବିଭାଗ',
    slaHours: 8,
  },
  drainage: {
    code: 'DEPT-DRAINAGE',
    name: 'WATCO / Municipal Drainage & Flood Control',
    nameOr: 'WATCO / ପୌର ଜଳନିଷ୍କାସନ ଓ ବନ୍ୟା ନିୟନ୍ତ୍ରଣ',
    slaHours: 6,
  },
  building: {
    code: 'DEPT-REVENUE-BLDG',
    name: 'District Revenue & Structural Assessment Cell',
    nameOr: 'ଜିଲ୍ଲା ରାଜସ୍ୱ ଓ ଗୃହ କ୍ଷତି ଆକଳନ ସେଲ୍',
    slaHours: 24,
  },
  public_property: {
    code: 'DEPT-PUBLIC-INFRA',
    name: 'Municipal / Block Public Infrastructure Unit',
    nameOr: 'ପୌର / ବ୍ଲକ୍ ସାଧାରଣ ସମ୍ପତ୍ତି ବିଭାଗ',
    slaHours: 12,
  },
  other: {
    code: 'DEPT-DEOC',
    name: 'District Emergency Operations Centre (DEOC)',
    nameOr: 'ଜିଲ୍ଲା ଜରୁରୀକାଳୀନ ପରିଚାଳନା କେନ୍ଦ୍ର (DEOC)',
    slaHours: 6,
  },
};

export function resolveDepartment(category) {
  return DEPARTMENT_ROUTING[category] || DEPARTMENT_ROUTING.other;
}

function detectImageSignature(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

async function callGeminiVision({ buffer, mimeType, category }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;

  const controller = new AbortController();
  const timeoutMs = Number(process.env.AI_VISION_TIMEOUT_MS || 10000);
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const prompt = `You are a disaster-damage recognition assistant for Odisha Disaster Connect (OSDMA).
Analyze what is visually present in this photo for selected damage category "${category}".
Focus strictly on damage recognition and category relevance; do not assess whether the image is AI-generated.
Return ONLY valid JSON with these exact keys:
{
  "relevant": boolean (true if photo appears relevant to physical/environmental damage or hazard, false if clearly unrelated),
  "clarityOk": boolean (true if clear enough for field engineers to inspect, false if very blurry/dark/unreadable),
  "isBlurry": boolean (true if noticeably blurry or out of focus),
  "detectedCategory": one of ["tree","electric_pole","building","road","drainage","public_property","other"],
  "severity": one of ["low","medium","high","critical"],
  "confidence": number between 0 and 1,
  "visibleObjects": string (concise description of visible objects and conditions),
  "uncertainty": string (any image quality limitations, blur, lighting issues, or ambiguity),
  "message": string (1 concise advisory sentence summarizing visual relevance for staff review)
}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey.trim()
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: mimeType || 'image/jpeg',
                    data: buffer.toString('base64'),
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.1,
          },
        }),
      }
    );

    if (!response.ok) return null;
    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;
    return JSON.parse(text);
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function verifyPhotoWithAi({
  buffer,
  mimeType,
  fileName = 'photo.jpg',
  category = 'other',
  description = '',
  reportLocation = null,
  knownHashes = {},
}) {
  const sig = detectImageSignature(buffer);
  const validFormat = Boolean(sig);
  const clarityOk = validFormat && buffer.length >= 6000;

  const [exif, aiAuthenticity] = await Promise.all([
    extractPhotoExifMetadata(buffer),
    assessAiImageAuthenticity({
      buffer,
      mimeType: sig || mimeType,
      fileName,
    }),
  ]);
  const locationComparison = compareReportLocation(exif, reportLocation);

  const hashes = { ...computeImageHashes(buffer), sizeBytes: buffer.length };
  const duplicateInfo = detectDuplicateImage(hashes, knownHashes);

  let aiVision = null;
  try {
    aiVision = await callGeminiVision({
      buffer,
      mimeType: sig || mimeType,
      category,
    });
  } catch {
    aiVision = null;
  }

  let effectiveCategory = category;
  let relevant = null;
  let finalClarity = clarityOk;
  let isBlurry = !clarityOk;
  let severity = 'medium';
  let confidence = 0;
  let verificationSource = 'ai-unavailable';
  let visibleObjects = null;
  let uncertainty = 'Damage recognition service is not connected; manual staff inspection required.';
  let message = '';
  let aiAvailable = false;

  if (aiVision && typeof aiVision.relevant === 'boolean') {
    aiAvailable = true;
    relevant = aiVision.relevant;
    finalClarity = typeof aiVision.clarityOk === 'boolean' ? aiVision.clarityOk : clarityOk;
    isBlurry = typeof aiVision.isBlurry === 'boolean' ? aiVision.isBlurry : !finalClarity;
    if (aiVision.detectedCategory && DEPARTMENT_ROUTING[aiVision.detectedCategory]) {
      effectiveCategory = aiVision.detectedCategory;
    }
    severity = aiVision.severity || 'medium';
    confidence = typeof aiVision.confidence === 'number' ? aiVision.confidence : 0.85;
    visibleObjects = aiVision.visibleObjects || aiVision.message || null;
    uncertainty =
      aiVision.uncertainty ||
      'AI analysis is advisory only and cannot conclusively prove image authenticity.';
    message = aiVision.message || '';
    verificationSource = 'gemini-vision';
  } else {
    // Infer routing category from description/filename only if user picked 'other'
    const hint = `${fileName} ${description}`.toLowerCase();
    if (category === 'other') {
      if (/pole|wire|electric|transformer|spark|ବିଦ୍ୟୁତ୍/.test(hint)) effectiveCategory = 'electric_pole';
      else if (/tree|branch|fallen|ଗଛ/.test(hint)) effectiveCategory = 'tree';
      else if (/road|bridge|crack|highway|ରାସ୍ତା/.test(hint)) effectiveCategory = 'road';
      else if (/drain|water|flood|sewer|ଜଳ/.test(hint)) effectiveCategory = 'drainage';
      else if (/house|wall|roof|school|building|ଘର/.test(hint)) effectiveCategory = 'building';
    }
    if (/spark|live wire|collapsed|trapped|blocked|urgent/.test(hint)) {
      severity = 'high';
    }
  }

  const dept = resolveDepartment(effectiveCategory);

  if (!message) {
    if (!validFormat) {
      message = 'Uploaded file is not a valid JPEG/PNG/WEBP image.';
    } else if (!finalClarity) {
      message = `Image size is small (${Math.round(buffer.length / 1024)} KB); a clearer photo helps staff review.`;
    } else if (!aiAvailable) {
      message = 'AI image analysis service is unavailable; photo metadata and hash checks completed for staff review.';
    } else {
      message = `Advisory AI check completed for ${dept.name} (${dept.code}).`;
    }
  }

  const aiAnalysis = {
    available: aiAvailable,
    relevant,
    clarityOk: finalClarity,
    isBlurry,
    detectedCategory: effectiveCategory,
    severity,
    confidence,
    visibleObjects,
    uncertainty,
    verificationSource,
    message,
  };

  const assessment = assessEvidence({
    exif,
    locationComparison,
    aiAnalysis,
    aiAuthenticity,
    duplicateInfo,
  });

  const checksSummary = buildVerificationChecksSummary({
    exif,
    locationComparison,
    validFormat,
    clarityOk: finalClarity,
    duplicateInfo,
    aiAuthenticity,
  });

  return {
    available: aiAvailable,
    validFormat,
    relevant: relevant ?? validFormat,
    clarityOk: finalClarity,
    possibleDuplicate: duplicateInfo.isDuplicate,
    duplicateInfo,
    hash: hashes.sha256,
    structuralBins: hashes.structuralBins,
    sizeBytes: hashes.sizeBytes,
    exif,
    locationComparison,
    aiAnalysis,
    aiAuthenticity,
    checksSummary,
    assessment,
    suggestedCategory: effectiveCategory,
    recommendedDepartment: dept.name,
    recommendedDepartmentOr: dept.nameOr,
    departmentCode: dept.code,
    slaHours: dept.slaHours,
    severity,
    confidence,
    verificationSource,
    message,
  };
}

export async function generateAiSahayataReply({
  message,
  language = 'en',
  history = [],
  shelters = [],
  alerts = [],
}) {
  const apiKey = process.env.GEMINI_API_KEY;
  const isOr = language === 'or';

  const openShelters = shelters.filter((s) => s.status !== 'full');
  const shelterSummary = openShelters
    .slice(0, 3)
    .map((s) => `${isOr ? s.nameOr || s.name : s.name} (${s.occupied}/${s.capacity})`)
    .join('; ');
  const alertSummary = alerts
    .slice(0, 2)
    .map((a) => (isOr ? a.titleOr || a.title : a.title))
    .join('; ');

  if (apiKey && apiKey.trim()) {
    try {
      const systemText = `You are AI Sahayata, the official citizen disaster-support assistant for Odisha Disaster Connect (OSDMA).
Respond in ${isOr ? 'simple, clear Odia (ଓଡ଼ିଆ)' : 'simple, clear English'}.
Be calm, practical, concise (under 110 words), and accurate for rural/elderly citizens.
Live context from Odisha Disaster Connect database:
- Active alerts: ${alertSummary || 'None'}
- Available shelters: ${shelterSummary || 'Check Shelters page'}
- Emergency numbers: 112 (Emergency), 1070 (State Helpline), 1077 (District Helpline), 108 (Ambulance).
Never invent shelters or fake approvals.`;

      const contents = [
        ...history.slice(-4).map((h) => ({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.text }],
        })),
        { role: 'user', parts: [{ text: message }] },
      ];

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
          apiKey.trim()
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents,
            generationConfig: { temperature: 0.3, maxOutputTokens: 300 },
          }),
        }
      );

      if (res.ok) {
        const data = await res.json();
        const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (reply) {
          return {
            reply,
            sourceName: 'AI Sahayata (Gemini + OSDMA Live Context)',
            sourceUpdatedAt: new Date().toISOString(),
          };
        }
      }
    } catch {
      // Fall through to deterministic disaster assistant
    }
  }

  const lower = message.toLowerCase();
  const quickActions = [];

  if (/shelter|stay|evacuate|ଆଶ୍ରୟ|ରହିବା/.test(lower)) {
    quickActions.push('shelters', 'emergency_map');
    const reply = isOr
      ? `ବର୍ତ୍ତମାନ ${openShelters.length}ଟି ଆଶ୍ରୟସ୍ଥଳୀରେ ସ୍ଥାନ ଉପଲବ୍ଧ ଅଛି: ${shelterSummary || 'ଆଶ୍ରୟସ୍ଥଳୀ ତାଲିକା ଦେଖନ୍ତୁ'}। ଜରୁରୀ ହେଲେ ୧୧୨ କିମ୍ବା ୧୦୭୦ କୁ କଲ୍ କରନ୍ତୁ।`
      : `There are currently ${openShelters.length} shelters with space available: ${shelterSummary || 'open the Shelters screen to view details'}. Keep medicines, drinking water, and ID cards with you.`;
    return { reply, sourceName: 'OSDMA Live Shelter Directory', sourceUpdatedAt: new Date().toISOString(), quickActions };
  }

  if (/cyclone|storm|wind|rain|ବାତ୍ୟା|ଝଡ଼|ପବନ/.test(lower)) {
    quickActions.push('alerts', 'shelters');
    const reply = isOr
      ? `ବାତ୍ୟା ସମୟରେ: ୧) ପକ୍କା ଘର କିମ୍ବା ନିକଟସ୍ଥ ବାତ୍ୟା ଆଶ୍ରୟସ୍ଥଳୀ ଭିତରେ ରୁହନ୍ତୁ। ୨) ଝରକା ବନ୍ଦ ରଖନ୍ତୁ ଓ ବିଦ୍ୟୁତ୍ ମେନ୍ ସ୍ୱିଚ୍ ବନ୍ଦ କରନ୍ତୁ। ୩) ଭଙ୍ଗା ବିଦ୍ୟୁତ୍ ତାର କିମ୍ବା ଗଛ ପାଖକୁ ଯାଆନ୍ତୁ ନାହିଁ। ସକ୍ରିୟ ସତର୍କତା: ${alertSummary || 'ଆଲର୍ଟ ଦେଖନ୍ତୁ'}। ଜରୁରୀ ସାହାଯ୍ୟ: ୧୧୨ / ୧୦୭୦।`
      : `During a cyclone: 1) Stay indoors in a pucca building or move to the nearest cyclone shelter. 2) Switch off mains power/gas if flooding starts and stay away from glass windows. 3) Never touch fallen electric poles or wires. Active alerts: ${alertSummary || 'check Alerts'}. Emergency: 112 / 1070.`;
    return { reply, sourceName: 'OSDMA Cyclone Safety Protocol', sourceUpdatedAt: new Date().toISOString(), quickActions };
  }

  if (/flood|water|drown|snake|ବନ୍ୟା|ପାଣି/.test(lower)) {
    quickActions.push('need_assistance', 'alerts');
    const reply = isOr
      ? `ବନ୍ୟା ସମୟରେ: ବନ୍ୟା ପାଣିରେ ଚାଲନ୍ତୁ ନାହିଁ କିମ୍ବା ଗାଡ଼ି ଚଳାନ୍ତୁ ନାହିଁ। ପିଇବା ପାଣି ଫୁଟାଇ ବ୍ୟବହାର କରନ୍ତୁ। ସାପ କାମୁଡ଼ିଲେ କିମ୍ବା ପାଣିରେ ଫସିଲେ ତୁରନ୍ତ ୧୦୮ କିମ୍ବା ୧୧୨ କୁ କଲ୍ କରନ୍ତୁ।`
      : `During floods: Never walk or drive through moving floodwater. Boil drinking water and keep away from submerged electric poles. If trapped or in medical danger, call 112 or 108 immediately.`;
    return { reply, sourceName: 'OSDMA Flood Safety Protocol', sourceUpdatedAt: new Date().toISOString(), quickActions };
  }

  if (/damage|pole|tree|road|photo|report|କ୍ଷତି|ଫଟୋ|ଖୁଣ୍ଟ|ଗଛ/.test(lower)) {
    quickActions.push('report_damage', 'my_reports');
    const reply = isOr
      ? `କ୍ଷତି ରିପୋର୍ଟ କରିବାକୁ "Report" ଟ୍ୟାବ୍ ଖୋଲନ୍ତୁ। ଆପଣ ଫଟୋ ଅପଲୋଡ୍ କଲେ ଆମର AI ଫଟୋ ଯାଞ୍ଚ କରି ତୁରନ୍ତ ଉପଯୁକ୍ତ ବିଭାଗ (ଯଥା: ବିଦ୍ୟୁତ୍, ବନ/ODRAF, PWD ରାସ୍ତା) କୁ ପଠାଇଦେବ।`
      : `Open "Report" to submit damage with a photo. Our AI verifies the uploaded photo for clarity and damage type, then automatically routes it to the appropriate department (TPCODL Energy, Forest/ODRAF, PWD Roads, or WATCO).`;
    return { reply, sourceName: 'AI Damage Triage System', sourceUpdatedAt: new Date().toISOString(), quickActions };
  }

  if (/missing|family|lost|ନିଖୋଜ|ପରିବାର/.test(lower)) {
    quickActions.push('missing_person', 'my_reports');
    const reply = isOr
      ? `ନିଖୋଜ ବ୍ୟକ୍ତିଙ୍କ ରିପୋର୍ଟ କରିବାକୁ "Missing Person" ପୃଷ୍ଠାରେ ଲଗଇନ୍ କରି ଶେଷ ଜଣାଶୁଣା ସ୍ଥାନ ଓ ବିବରଣୀ ଦିଅନ୍ତୁ। ଆପଣଙ୍କ ତଥ୍ୟ କେବଳ ଅଧିକୃତ ଉଦ୍ଧାରକାରୀଙ୍କ ପାଇଁ ସୁରକ୍ଷିତ ରହେ।`
      : `Sign in and open Missing Person Reporting to submit the person's details and last known location. Your report stays private and is shared only with authorized rescue coordinators.`;
    return { reply, sourceName: 'Family Reconnection Desk', sourceUpdatedAt: new Date().toISOString(), quickActions };
  }

  quickActions.push('alerts', 'shelters', 'report_damage');
  const fallbackReply = isOr
    ? `ନମସ୍କାର! ମୁଁ AI ସହାୟତା। ଆପଣ ବାତ୍ୟା/ବନ୍ୟା ସୁରକ୍ଷା, ନିକଟସ୍ଥ ଆଶ୍ରୟସ୍ଥଳୀ (${openShelters.length}ଟି ଖୋଲା ଅଛି), କ୍ଷତି ରିପୋର୍ଟ କିମ୍ବା ଜରୁରୀ ସହାୟତା (୧୧୨ / ୧୦୭୦) ବିଷୟରେ ପଚାରିପାରିବେ।`
    : `Hello! I am AI Sahayata. Ask me about cyclone/flood safety, open shelters (${openShelters.length} currently available), AI-verified damage reporting, relief guidance, or call 112 / 1070 for immediate rescue.`;
  return {
    reply: fallbackReply,
    sourceName: 'OSDMA Citizen Assistant',
    sourceUpdatedAt: new Date().toISOString(),
    quickActions,
  };
}
