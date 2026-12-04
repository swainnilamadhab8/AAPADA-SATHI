import crypto from 'node:crypto';
import { assessAiImageAuthenticity } from './aiAuthenticityDetector.mjs';
import { callGroqChat, isGroqConfigured } from './groqClient.mjs';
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
  house_shelter: {
    code: 'DEPT-REVENUE-BLDG',
    name: 'District Revenue & Structural Assessment Cell',
    nameOr: 'ଜିଲ୍ଲା ରାଜସ୍ୱ ଓ ଗୃହ କ୍ଷତି ଆକଳନ ସେଲ୍',
    slaHours: 24,
  },
  crop_agriculture: {
    code: 'DEPT-AGRI',
    name: 'Department of Agriculture & Farmers Empowerment',
    nameOr: 'କୃଷି ଓ କୃଷକ ସଶକ୍ତିକରଣ ବିଭାଗ',
    slaHours: 24,
  },
  livestock_poultry: {
    code: 'DEPT-ARD',
    name: 'Fisheries & Animal Resources Development (ARD)',
    nameOr: 'ମତ୍ସ୍ୟ ଓ ପ୍ରାଣୀ ସମ୍ପଦ ବିକାଶ ବିଭାଗ',
    slaHours: 12,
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

function sanitizeVisionResult(raw, selectedCategory) {
  if (!raw || typeof raw !== 'object') return null;

  const qualityValues = ['clear', 'blurry', 'unusable'];
  const matchValues = ['match', 'mismatch', 'uncertain'];
  const relevanceValues = ['relevant', 'not_relevant', 'uncertain'];
  const recValues = ['accept', 'retake_photo', 'manual_review'];
  const catValues = [
    'house_shelter',
    'crop_agriculture',
    'livestock_poultry',
    'tree',
    'electric_pole',
    'building',
    'road',
    'drainage',
    'public_property',
    'other',
  ];
  const sevValues = ['low', 'medium', 'high', 'critical'];
  const aiGenValues = ['likely_original_camera_photo', 'possible_ai_generated', 'inconclusive'];

  const image_quality = qualityValues.includes(raw.image_quality) ? raw.image_quality : 'clear';
  const category_match = matchValues.includes(raw.category_match) ? raw.category_match : 'uncertain';
  const description_match = matchValues.includes(raw.description_match)
    ? raw.description_match
    : 'uncertain';
  const relevance = relevanceValues.includes(raw.relevance) ? raw.relevance : 'uncertain';
  const recommendation = recValues.includes(raw.recommendation)
    ? raw.recommendation
    : relevance === 'relevant' && image_quality === 'clear'
      ? 'accept'
      : image_quality !== 'clear'
        ? 'retake_photo'
        : 'manual_review';

  let confidence = Number(raw.confidence);
  if (!Number.isFinite(confidence)) confidence = 0.5;
  if (confidence > 1 && confidence <= 100) confidence = confidence / 100;
  confidence = Math.max(0, Math.min(1, Number(confidence.toFixed(2))));

  const detected_objects = Array.isArray(raw.detected_objects)
    ? raw.detected_objects.map((x) => String(x).trim()).filter(Boolean).slice(0, 10)
    : [];
  const observed_damage = Array.isArray(raw.observed_damage)
    ? raw.observed_damage.map((x) => String(x).trim()).filter(Boolean).slice(0, 10)
    : [];

  const detectedCategory = catValues.includes(raw.detectedCategory)
    ? raw.detectedCategory
    : selectedCategory;
  const severity = sevValues.includes(raw.severity) ? raw.severity : 'medium';
  const aiGenerationAssessment = aiGenValues.includes(raw.aiGenerationAssessment)
    ? raw.aiGenerationAssessment
    : 'inconclusive';

  let aiGenConf = Number(raw.aiGenerationConfidence);
  if (!Number.isFinite(aiGenConf)) aiGenConf = 0.5;
  if (aiGenConf > 1 && aiGenConf <= 100) aiGenConf = aiGenConf / 100;
  aiGenConf = Math.max(0, Math.min(1, Number(aiGenConf.toFixed(2))));

  const reason = String(raw.reason || raw.message || '').trim();

  return {
    image_quality,
    detected_objects,
    observed_damage,
    selected_category: String(raw.selected_category || selectedCategory || 'other'),
    category_match,
    description_match,
    relevance,
    confidence,
    reason,
    recommendation,
    detectedCategory,
    severity,
    aiGenerationAssessment,
    aiGenerationConfidence: aiGenConf,
    aiGenerationReason: String(raw.aiGenerationReason || '').trim(),
  };
}

async function callGeminiVision({ buffer, mimeType, category, description = '' }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) return null;

  const controller = new AbortController();
  const timeoutMs = Number(process.env.AI_VISION_TIMEOUT_MS || 25000);
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const model =
    process.env.GEMINI_VISION_MODEL?.trim() ||
    process.env.GEMINI_CHAT_MODEL?.trim() ||
    GEMINI_CHAT_MODEL;

  const cleanDesc = String(description || '').trim();
  const prompt = `You are a disaster-damage photo verification assistant for Odisha Disaster Connect.
Carefully inspect the actual uploaded image and compare THREE things:
1. Selected damage category: "${category}" (categories: building/house, tree, electric_pole, road, drainage/flooding, public_property/bridge, other)
2. Citizen's written description: ${cleanDesc ? `"${cleanDesc}"` : '(not provided yet)'}
3. Actual visual content in the photo.

Rules:
- Identify visible objects and any visible physical damage (e.g. fallen electric pole, collapsed roof, flooded street, uprooted tree, damaged bridge).
- If the photo clearly shows a DIFFERENT scene (e.g. flooded road for electric_pole, or healthy undamaged tree for tree damage, or unrelated indoor/selfie/random object), set relevance="not_relevant" and category_match="mismatch".
- If the photo is too blurry, dark, or unreadable to tell, set image_quality="blurry" or "unusable", relevance="uncertain", and recommendation="retake_photo".
- If there are extra objects in the background or the damage is partially visible/ambiguous, do NOT reject unfairly — set relevance="uncertain" and recommendation="manual_review".
- For aiGenerationAssessment: use "possible_ai_generated" ONLY if strong synthetic artifacts are visible; otherwise "likely_original_camera_photo" or "inconclusive".

Return ONLY valid JSON with these exact keys:
{
  "image_quality": "clear | blurry | unusable",
  "detected_objects": ["short object labels"],
  "observed_damage": ["short damage observations or 'none visible'"],
  "selected_category": "${category}",
  "category_match": "match | mismatch | uncertain",
  "description_match": "match | mismatch | uncertain",
  "relevance": "relevant | not_relevant | uncertain",
  "confidence": 0.0,
  "reason": "1 concise plain-English sentence explaining what is seen and why it matches or does not match",
  "recommendation": "accept | retake_photo | manual_review",
  "detectedCategory": "house_shelter | crop_agriculture | livestock_poultry | tree | electric_pole | building | road | drainage | public_property | other",
  "severity": "low | medium | high | critical",
  "aiGenerationAssessment": "likely_original_camera_photo | possible_ai_generated | inconclusive",
  "aiGenerationConfidence": 0.0,
  "aiGenerationReason": "brief visual cue note",
  "ocrGpsText": "exact visible GPS coordinate or timestamp watermark text in the image if any, otherwise null"
}`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey.trim(),
        },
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
            maxOutputTokens: 700,
          },
        }),
      }
    );

    if (!response.ok) return null;
    const data = await response.json().catch(() => ({}));
    const rawText = (data?.candidates?.[0]?.content?.parts || [])
      .filter((p) => typeof p?.text === 'string' && !p.thought)
      .map((p) => p.text)
      .join('')
      .trim();
    if (!rawText) return null;
    const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleanedJson);
    return sanitizeVisionResult(parsed, category);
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
  verifyLocation = true,
}) {
  const sig = detectImageSignature(buffer);
  const validFormat = Boolean(sig);
  const clarityOk = validFormat && buffer.length >= 6000;

  const [exif, detectedAuthenticity] = await Promise.all([
    verifyLocation ? extractPhotoExifMetadata(buffer) : Promise.resolve(null),
    assessAiImageAuthenticity({
      buffer,
      mimeType: sig || mimeType,
      fileName,
    }),
  ]);
  if (exif) {
    const ext = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : exif.imageFormat;
    console.info(
      `[EXIF-DIAG] ext=${ext} format=${exif.imageFormat} mime=${sig || mimeType || 'unknown'} sizeBytes=${buffer?.length || 0} gpsStatus=${exif.gpsStatus} dateTimeOriginal=${Boolean(exif.dateTimeOriginal)} makeModel=${Boolean(exif.make || exif.model)} processing=original_preserved_no_reencode`
    );
  }
  let aiAuthenticity = detectedAuthenticity;
  const locationComparison = verifyLocation ? compareReportLocation(exif, reportLocation) : null;

  const hashes = { ...computeImageHashes(buffer), sizeBytes: buffer.length };
  const duplicateInfo = detectDuplicateImage(hashes, knownHashes);

  let aiVision = null;
  try {
    aiVision = await callGeminiVision({
      buffer,
      mimeType: sig || mimeType,
      category,
      description,
    });
  } catch {
    aiVision = null;
  }

  // Use Gemini Vision as the authenticity estimate when no dedicated detector
  // or provenance signal is available. This remains advisory and is never
  // treated as proof that an image is genuine.
  if (
    (aiAuthenticity.status === 'ANALYSIS_UNAVAILABLE' || aiAuthenticity.status === 'ANALYSIS_FAILED') &&
    aiVision?.aiGenerationAssessment
  ) {
    const confidence = Number(aiVision.aiGenerationConfidence);
    if (
      aiVision.aiGenerationAssessment === 'possible_ai_generated' &&
      Number.isFinite(confidence) &&
      confidence >= 0.65
    ) {
      aiAuthenticity = {
        status: 'AI_GENERATION_SUSPECTED',
        probability: confidence,
        score: confidence,
        category: 'ai_generated_suspected',
        provider: 'gemini-vision-estimate',
        indicators: [String(aiVision.aiGenerationReason || 'Gemini Vision found possible synthetic-image cues.')],
        message: 'Gemini Vision found possible AI-generation cues. This estimate can be wrong.',
      };
    } else if (
      aiVision.aiGenerationAssessment === 'likely_original_camera_photo' &&
      Number.isFinite(confidence) &&
      confidence >= 0.75
    ) {
      aiAuthenticity = {
        status: 'NO_SIGNALS_DETECTED',
        probability: null,
        score: confidence,
        category: 'no_signals_detected',
        provider: 'gemini-vision-estimate',
        indicators: [],
        message: 'Gemini Vision found no strong visual AI-generation cues; this does not prove authenticity.',
      };
    } else {
      aiAuthenticity = {
        status: 'INCONCLUSIVE',
        probability: Number.isFinite(confidence) ? confidence : null,
        score: Number.isFinite(confidence) ? confidence : null,
        category: 'inconclusive',
        provider: 'gemini-vision-estimate',
        indicators: aiVision.aiGenerationReason ? [String(aiVision.aiGenerationReason)] : [],
        message: 'Gemini Vision could not confidently assess whether the image is AI-generated.',
      };
    }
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

  if (aiVision) {
    aiAvailable = true;
    relevant =
      aiVision.relevance === 'relevant'
        ? true
        : aiVision.relevance === 'not_relevant'
          ? false
          : null;
    finalClarity = aiVision.image_quality !== 'unusable';
    isBlurry = aiVision.image_quality === 'blurry' || aiVision.image_quality === 'unusable';
    if (aiVision.detectedCategory && DEPARTMENT_ROUTING[aiVision.detectedCategory]) {
      effectiveCategory = aiVision.detectedCategory;
    }
    severity = aiVision.severity || 'medium';
    confidence = aiVision.confidence;
    const obsParts = [
      aiVision.detected_objects.length
        ? `Objects: ${aiVision.detected_objects.join(', ')}`
        : '',
      aiVision.observed_damage.length
        ? `Damage: ${aiVision.observed_damage.join(', ')}`
        : '',
    ].filter(Boolean);
    visibleObjects = obsParts.join(' • ') || aiVision.reason || null;
    uncertainty =
      aiVision.relevance === 'uncertain' || aiVision.image_quality !== 'clear'
        ? aiVision.reason || 'Photo requires human staff review.'
        : 'AI analysis is advisory only and cannot conclusively prove image authenticity.';
    message = aiVision.reason || '';
    verificationSource = 'gemini-vision';
    if (aiAuthenticity?.status === 'ANALYSIS_UNAVAILABLE' && aiVision.aiGenerationAssessment) {
      if (aiVision.aiGenerationAssessment === 'possible_ai_generated') {
        aiAuthenticity = {
          status: 'AI_GENERATION_SUSPECTED',
          probability: aiVision.aiGenerationConfidence ?? null,
          score: aiVision.aiGenerationConfidence ?? null,
          category: 'ai_generated_suspected',
          provider: 'gemini-vision-advisory',
          indicators: [aiVision.aiGenerationReason || 'Visual synthetic artifacts noted by vision model'],
          message: 'Advisory: Vision model flagged possible AI-generated visual cues. Mandatory human review required.',
        };
      } else if (aiVision.aiGenerationAssessment === 'inconclusive') {
        aiAuthenticity = {
          status: 'INCONCLUSIVE',
          probability: aiVision.aiGenerationConfidence ?? null,
          score: aiVision.aiGenerationConfidence ?? null,
          category: 'inconclusive',
          provider: 'gemini-vision-advisory',
          indicators: aiVision.aiGenerationReason ? [aiVision.aiGenerationReason] : [],
          message: 'Advisory: AI-generation assessment is inconclusive. Human review required.',
        };
      } else if (aiVision.aiGenerationAssessment === 'likely_original_camera_photo') {
        aiAuthenticity = {
          status: 'NO_SIGNALS_DETECTED',
          probability: aiVision.aiGenerationConfidence ?? null,
          score: aiVision.aiGenerationConfidence ?? null,
          category: 'no_signals_detected',
          provider: 'gemini-vision-advisory',
          indicators: [],
          message: 'No AI-generation visual signals detected (advisory only; not proof of authenticity).',
        };
      }
    }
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
    ocrGpsText:
      typeof aiVision?.ocrGpsText === 'string' && aiVision.ocrGpsText.trim() && aiVision.ocrGpsText.trim() !== 'null'
        ? aiVision.ocrGpsText.trim()
        : null,
    structured: aiVision || null,
  };

  const assessment = assessEvidence({
    exif,
    locationComparison,
    aiAnalysis,
    aiAuthenticity,
    duplicateInfo,
    verifyLocation,
  });

  const checksSummary = buildVerificationChecksSummary({
    exif,
    locationComparison,
    validFormat,
    clarityOk: finalClarity,
    duplicateInfo,
    aiAuthenticity,
    verifyLocation,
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

export function isEmergencyPhotoAccepted(analysis) {
  return Boolean(
    analysis?.validFormat === true &&
      analysis?.aiAnalysis?.available === true &&
      analysis?.aiAnalysis?.relevant === true &&
      analysis?.aiAnalysis?.clarityOk === true &&
      analysis?.possibleDuplicate === false &&
      analysis?.aiAuthenticity?.status === 'NO_SIGNALS_DETECTED'
  );
}

export class GeminiChatError extends Error {
  constructor(code) {
    super(code);
    this.name = 'GeminiChatError';
    this.code = code;
  }
}

export const GEMINI_CHAT_MODEL = process.env.GEMINI_CHAT_MODEL?.trim() || 'gemini-3.5-flash-lite';

function normalizeGeminiHistory(history, currentMessage) {
  const cleaned = (Array.isArray(history) ? history : [])
    .filter(
      (item) =>
        item &&
        (item.role === 'user' || item.role === 'assistant' || item.role === 'model') &&
        typeof item.text === 'string' &&
        item.text.trim().length > 0
    )
    .map((item) => ({
      role: item.role === 'assistant' || item.role === 'model' ? 'model' : 'user',
      parts: [{ text: item.text.trim() }],
    }));

  // Avoid duplicating the current user message if the caller already appended it to history
  const last = cleaned[cleaned.length - 1];
  if (last && last.role === 'user' && last.parts[0].text === currentMessage) {
    cleaned.pop();
  }

  const windowed = cleaned.slice(-8);
  while (windowed.length > 0 && windowed[0].role === 'model') {
    windowed.shift();
  }
  windowed.push({ role: 'user', parts: [{ text: currentMessage }] });
  return windowed;
}

export async function generateAiSahayataReply({
  message,
  language = 'en',
  history = [],
  shelters = [],
  alerts = [],
  voiceAssistMode = false,
}) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const groqAvailable = isGroqConfigured();
  if (!apiKey && !groqAvailable) {
    return {
      ok: false,
      statusCode: 500,
      code: 'missing_api_key',
      error: 'AI API key is not configured on the backend server.',
    };
  }

  const cleanMessage = String(message || '').trim();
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

  const systemText = `You are AI Sahayata, the citizen disaster-support assistant for Odisha Disaster Connect.
Respond in ${isOr ? 'simple, clear Odia (ଓଡ଼ିଆ)' : 'simple, clear English'}.
Use the conversation history to answer follow-up questions accurately.
${
  voiceAssistMode
    ? `VOICE ASSISTANCE MODE IS ON (user may not read or type comfortably):
- Keep your response very short (under 65 words) and conversational.
- Ask ONLY ONE simple question at a time if more info is needed.
- Do NOT use Markdown symbols (*, **, #), URLs, or technical jargon.
- Explain what button or step to take next in plain words.`
    : `Be calm, practical, concise (under 130 words), and easy to read for rural and elderly citizens.`
}
You help citizens in simple step-by-step words with cyclone preparedness, flood safety, finding cyclone shelters, emergency assistance, relief application procedures, reporting damage (house, crop, livestock, road, electric pole), missing family member reporting, post-disaster precautions, and choosing the right form category or fields in Odisha Disaster Connect.
Current app context:
- Active alerts: ${alertSummary || 'None'}
- Open shelters (${openShelters.length}): ${shelterSummary || 'Check the Shelters page'}
- Verified emergency numbers: 112 (National Emergency), 1070 (State Disaster Helpline), 1077 (District Helpline), 108 (Ambulance).
Safety rules: Prioritize immediate life safety. Never invent government schemes, shelters, alerts, rescue availability, or relief eligibility rules. Never pretend you have contacted rescue services; tell citizens in immediate danger to call 112 or 108 directly.`;

  const runGroqFallback = async () => {
    if (!groqAvailable) return null;
    const groqMessages = [{ role: 'system', content: systemText }];
    for (const item of Array.isArray(history) ? history.slice(-8) : []) {
      const role = item?.role === 'assistant' || item?.role === 'model' ? 'assistant' : 'user';
      const content = String(item?.text || item?.content || '').trim();
      if (content) groqMessages.push({ role, content });
    }
    groqMessages.push({ role: 'user', content: cleanMessage });
    const groqRes = await callGroqChat({
      messages: groqMessages,
      temperature: 0.35,
      maxTokens: 1200,
      timeoutMs: Number(process.env.GROQ_CHAT_TIMEOUT_MS || 20000),
    });
    if (!groqRes.ok) return groqRes;
    return {
      ok: true,
      reply: groqRes.content,
      model: groqRes.model,
      sourceName: `Groq (${groqRes.model})`,
      sourceUpdatedAt: new Date().toISOString(),
    };
  };

  if (!apiKey) {
    const groqOnly = await runGroqFallback();
    if (groqOnly?.ok) return groqOnly;
    return groqOnly || { ok: false, statusCode: 503, code: 'ai_unavailable' };
  }

  const contents = normalizeGeminiHistory(history, cleanMessage);
  const model = process.env.GEMINI_CHAT_MODEL?.trim() || GEMINI_CHAT_MODEL;
  const configuredTimeout = Number(process.env.GEMINI_CHAT_TIMEOUT_MS || 45000);
  const timeoutMs = Number.isFinite(configuredTimeout)
    ? Math.max(5000, Math.min(configuredTimeout, 60000))
    : 45000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let primaryError = null;
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 1200,
          },
        }),
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const apiStatus = String(data?.error?.status || '');
      const apiMessage = String(data?.error?.message || '');
      if (response.status === 401 || response.status === 403 || apiStatus === 'API_KEY_INVALID') {
        primaryError = { ok: false, statusCode: 401, code: 'invalid_api_key' };
      } else if (response.status === 429 || apiStatus === 'RESOURCE_EXHAUSTED') {
        primaryError = { ok: false, statusCode: 429, code: 'quota_exceeded' };
      } else if (response.status === 404) {
        primaryError = { ok: false, statusCode: 503, code: 'model_unavailable' };
      } else if (/API_KEY_INVALID|API key not valid/i.test(apiMessage)) {
        primaryError = { ok: false, statusCode: 401, code: 'invalid_api_key' };
      } else {
        primaryError = { ok: false, statusCode: 502, code: 'upstream_error' };
      }
    } else {
      const reply = (data?.candidates?.[0]?.content?.parts || [])
        .filter((part) => typeof part?.text === 'string' && !part.thought)
        .map((part) => part.text)
        .join('')
        .trim();
      if (!reply) {
        primaryError = { ok: false, statusCode: 502, code: 'empty_response' };
      } else {
        return {
          ok: true,
          reply,
          model,
          sourceName: `Gemini (${model})`,
          sourceUpdatedAt: new Date().toISOString(),
        };
      }
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      primaryError = { ok: false, statusCode: 504, code: 'timeout' };
    } else {
      primaryError = { ok: false, statusCode: 502, code: 'network_error' };
    }
  } finally {
    clearTimeout(timer);
  }

  // Fallback to Groq when Gemini is unavailable, rate-limited, or has transient/API errors
  if (groqAvailable) {
    const groqRes = await runGroqFallback();
    if (groqRes?.ok) {
      return groqRes;
    }
  }
  return primaryError || { ok: false, statusCode: 502, code: 'ai_unavailable' };
}

export async function transcribeAndNormalizeVoice({
  audioBase64,
  mimeType = 'audio/webm',
  rawText,
  targetLanguage = 'en',
}) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      statusCode: 503,
      code: 'ai_unavailable',
      error: 'Voice transcription provider key is not configured on the backend server.',
    };
  }

  const isOr = targetLanguage === 'or';
  const cleanRawText = typeof rawText === 'string' ? rawText.trim() : '';
  if (!audioBase64 && !cleanRawText) {
    return {
      ok: false,
      statusCode: 400,
      code: 'no_speech',
      error: 'No audio or speech text provided.',
    };
  }

  const systemPrompt = `You are a speech recognition and language normalization engine for Odisha Disaster Connect.
The speaker may speak Odia (including regional coastal/western/southern Odisha accents), English, or mixed Odia-English.
Target output language: ${isOr ? 'Odia in standard Odia Unicode script (ଓଡ଼ିଆ) — NEVER Romanized Odia' : 'clear, natural English'}.

Tasks:
1. Transcribe the spoken words accurately (or restore Romanized Odia speech text into Odia Unicode).
2. Fix obvious speech-to-text errors using disaster-relief context (locations in Odisha, flood, cyclone, shelter, damage, missing person, volunteer tasks).
3. ${
    isOr
      ? 'Output Odia words strictly in native Odia Unicode script (ଓଡ଼ିଆ), NEVER Romanized Odia. NEVER translate Odia speech into English. For mixed Odia-English speech, keep English technical terms while writing Odia words in Odia Unicode script.'
      : 'Output English speech in clear, natural English. NEVER convert English speech into Odia.'
  }
4. If the audio contains only silence, background noise, or no intelligible speech, set hasSpeech to false and leave transcript empty.

Respond ONLY with valid JSON:
{
  "hasSpeech": boolean,
  "detectedLanguage": "or" | "en" | "mixed",
  "rawTranscript": "string",
  "transcript": "string"
}`;

  const parts = [];
  if (audioBase64) {
    parts.push({
      inlineData: {
        mimeType: String(mimeType || 'audio/webm').split(';')[0],
        data: audioBase64,
      },
    });
    parts.push({
      text: `Listen carefully to this audio and output JSON in ${isOr ? 'Odia Unicode script' : 'English'}.`,
    });
  } else {
    parts.push({
      text: `Normalize and convert this speech transcript into ${isOr ? 'Odia Unicode script' : 'English'}:\n"${cleanRawText}"`,
    });
  }

  const model = process.env.GEMINI_VOICE_MODEL?.trim() || process.env.GEMINI_CHAT_MODEL?.trim() || GEMINI_CHAT_MODEL;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 800,
            responseMimeType: 'application/json',
          },
        }),
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const apiStatus = String(data?.error?.status || '');
      const apiMessage = String(data?.error?.message || '');
      if (
        response.status === 401 ||
        response.status === 403 ||
        apiStatus === 'API_KEY_INVALID' ||
        /API_KEY_INVALID|API key not valid/i.test(apiMessage)
      ) {
        return { ok: false, statusCode: 401, code: 'invalid_api_key', error: 'Invalid API key.' };
      }
      if (response.status === 429 || apiStatus === 'RESOURCE_EXHAUSTED') {
        return { ok: false, statusCode: 429, code: 'rate_limited', error: 'Rate limit reached.' };
      }
      return { ok: false, statusCode: 502, code: 'upstream_error', error: 'Voice provider error.' };
    }

    const rawJson = (data?.candidates?.[0]?.content?.parts || [])
      .filter((p) => typeof p?.text === 'string' && !p.thought)
      .map((p) => p.text)
      .join('')
      .trim();

    let parsed = null;
    try {
      const cleaned = rawJson.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      parsed = JSON.parse(cleaned);
    } catch {
      if (rawJson) {
        parsed = {
          hasSpeech: true,
          detectedLanguage: isOr ? 'or' : 'en',
          rawTranscript: rawJson,
          transcript: rawJson,
        };
      }
    }

    if (!parsed || !parsed.hasSpeech || !String(parsed.transcript || '').trim()) {
      return {
        ok: false,
        statusCode: 422,
        code: 'no_speech',
        error: 'No clear speech was detected in the recording.',
      };
    }

    return {
      ok: true,
      transcript: String(parsed.transcript).trim(),
      rawTranscript: String(parsed.rawTranscript || parsed.transcript).trim(),
      detectedLanguage: parsed.detectedLanguage || (isOr ? 'or' : 'en'),
      targetLanguage,
      provider: `Gemini (${model})`,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { ok: false, statusCode: 504, code: 'timeout', error: 'Voice transcription timed out.' };
    }
    return { ok: false, statusCode: 502, code: 'network_error', error: 'Voice network error.' };
  } finally {
    clearTimeout(timer);
  }
}

export async function synthesizeVoiceSpeech({ text, language = 'en' }) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      statusCode: 503,
      code: 'ai_unavailable',
      error: 'TTS provider key is not configured on the backend server.',
    };
  }

  const cleanText = String(text || '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[`*_~#>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);

  if (!cleanText) {
    return { ok: false, statusCode: 400, code: 'invalid_request', error: 'Text is required.' };
  }

  const model = process.env.GEMINI_TTS_MODEL?.trim() || 'gemini-3.8-flash-tts';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text:
                    language === 'or'
                      ? `Read the following Odia text clearly and naturally in Odia:\n${cleanText}`
                      : `Read the following English text clearly and calmly:\n${cleanText}`,
                },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
            },
          },
        }),
      }
    );

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 429) {
        return { ok: false, statusCode: 429, code: 'rate_limited', error: 'TTS rate limit reached.' };
      }
      return { ok: false, statusCode: 502, code: 'upstream_error', error: 'TTS provider error.' };
    }

    const inline = (data?.candidates?.[0]?.content?.parts || []).find((p) => p?.inlineData?.data)?.inlineData;
    if (!inline?.data) {
      return { ok: false, statusCode: 502, code: 'empty_response', error: 'No audio returned by TTS.' };
    }

    return {
      ok: true,
      audioBase64: inline.data,
      mimeType: inline.mimeType || 'audio/wav',
      provider: `Gemini (${model})`,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { ok: false, statusCode: 504, code: 'timeout', error: 'TTS request timed out.' };
    }
    return { ok: false, statusCode: 502, code: 'network_error', error: 'TTS network error.' };
  } finally {
    clearTimeout(timer);
  }
}
