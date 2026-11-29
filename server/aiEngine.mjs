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
Analyze what is visually present in this photo for the selected emergency type "${category}".
Mark it relevant only when the visible scene clearly fits the selected emergency type; mark it false when it is clearly unrelated.
Also assess whether the image appears to be a genuine camera photo or AI-generated. Use "likely_original_camera_photo" only when there are clear photographic cues; use "possible_ai_generated" only when there are clear synthetic-image cues; otherwise use "inconclusive". This is a visual estimate, not proof of authenticity.
Return ONLY valid JSON with these exact keys:
{
  "relevant": boolean (true if photo appears relevant to physical/environmental damage or hazard, false if clearly unrelated),
  "clarityOk": boolean (true if clear enough for field engineers to inspect, false if very blurry/dark/unreadable),
  "isBlurry": boolean (true if noticeably blurry or out of focus),
  "detectedCategory": one of ["tree","electric_pole","building","road","drainage","public_property","other"],
  "severity": one of ["low","medium","high","critical"],
  "confidence": number between 0 and 1,
  "aiGenerationAssessment": one of ["likely_original_camera_photo","possible_ai_generated","inconclusive"],
  "aiGenerationConfidence": number between 0 and 1,
  "aiGenerationReason": string (brief visible cues supporting the authenticity estimate),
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
  if (!apiKey) {
    return {
      ok: false,
      statusCode: 500,
      code: 'missing_api_key',
      error: 'Gemini API key is not configured on the backend server.',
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
You help citizens operate Odisha Disaster Connect: alerts, cyclone shelters, damage reports (house, tree, electric pole, road, flood), missing-person reports, relief assistance, emergency/recovery maps, shelter complaints, and switching English/Odia language.
Current app context:
- Active alerts: ${alertSummary || 'None'}
- Open shelters (${openShelters.length}): ${shelterSummary || 'Check the Shelters page'}
- Emergency numbers: 112 (Emergency), 1070 (State Helpline), 1077 (District Helpline), 108 (Ambulance).
Safety rules: Prioritize immediate life safety. Never invent shelters, alerts, rescue availability, or guarantee relief/compensation approval.`;

  const contents = normalizeGeminiHistory(history, cleanMessage);
  const model = process.env.GEMINI_CHAT_MODEL?.trim() || GEMINI_CHAT_MODEL;
  const configuredTimeout = Number(process.env.GEMINI_CHAT_TIMEOUT_MS || 45000);
  const timeoutMs = Number.isFinite(configuredTimeout)
    ? Math.max(5000, Math.min(configuredTimeout, 60000))
    : 45000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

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
        return { ok: false, statusCode: 401, code: 'invalid_api_key' };
      }
      if (response.status === 429 || apiStatus === 'RESOURCE_EXHAUSTED') {
        return { ok: false, statusCode: 429, code: 'quota_exceeded' };
      }
      if (response.status === 404) {
        return { ok: false, statusCode: 503, code: 'model_unavailable' };
      }
      if (/API_KEY_INVALID|API key not valid/i.test(apiMessage)) {
        return { ok: false, statusCode: 401, code: 'invalid_api_key' };
      }
      return { ok: false, statusCode: 502, code: 'upstream_error' };
    }

    const reply = (data?.candidates?.[0]?.content?.parts || [])
      .filter((part) => typeof part?.text === 'string' && !part.thought)
      .map((part) => part.text)
      .join('')
      .trim();
    if (!reply) return { ok: false, statusCode: 502, code: 'empty_response' };

    return {
      ok: true,
      reply,
      model,
      sourceName: `Gemini (${model})`,
      sourceUpdatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { ok: false, statusCode: 504, code: 'timeout' };
    }
    return { ok: false, statusCode: 502, code: 'network_error' };
  } finally {
    clearTimeout(timer);
  }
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
1. Transcribe the spoken words accurately (or normalize the provided raw speech text).
2. Fix obvious speech-to-text errors using disaster-relief context (locations in Odisha, flood, cyclone, shelter, damage, missing person, volunteer tasks).
3. Translate/convert the intended meaning into ${isOr ? 'natural, readable Odia Unicode script (ଓଡ଼ିଆ)' : 'clear, natural English'} without blind literal word-by-word translation.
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
