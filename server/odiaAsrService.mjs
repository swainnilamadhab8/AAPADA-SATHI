import { callGroqChat } from './groqClient.mjs';
import { GEMINI_CHAT_MODEL, transcribeAndNormalizeVoice } from './aiEngine.mjs';

const ODIA_UNICODE_RE = /[\u0B00-\u0B7F]/;

export function containsOdiaUnicode(text) {
  return ODIA_UNICODE_RE.test(String(text || ''));
}

/**
 * Language-aware Romanized Odia -> Odia Unicode script conversion.
 * Never translates Odia into English and preserves English technical terms
 * in mixed Odia-English speech.
 */
export async function transliterateRomanizedOdiaToUnicode(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) {
    return { ok: false, statusCode: 422, code: 'no_speech', error: 'No speech text provided.' };
  }
  if (containsOdiaUnicode(clean)) {
    return {
      ok: true,
      transcript: clean,
      rawTranscript: clean,
      detectedLanguage: 'or',
      targetLanguage: 'or',
      provider: 'native-odia-unicode',
    };
  }

  const systemPrompt = `You are an Odia phonetic transliteration and script restoration specialist.
Convert Romanized Odia (Odia written in English/Latin letters) into standard Odia Unicode script (ଓଡ଼ିଆ).

STRICT RULES:
1. Do NOT translate Odia into English. Keep the exact Odia words and meaning, only written in Odia Unicode script (e.g. "Mo ghara banyare budijaichi" -> "ମୋ ଘର ବନ୍ୟାରେ ବୁଡ଼ିଯାଇଛି।").
2. For mixed Odia-English speech, convert Odia words into Odia Unicode script and preserve English technical or proper terms (e.g., "hospital", "cyclone", "ambulance", "OTP", "road", "shelter") naturally as used in Odisha speech.
3. Do NOT invent extra words or change the meaning.
4. Respond ONLY with valid JSON:
{
  "transcript": "Odia Unicode string",
  "detectedLanguage": "or" | "mixed"
}`;

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    const groqRes = await callGroqChat({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `Convert to Odia Unicode script:\n"${clean}"` },
      ],
      temperature: 0.1,
      maxTokens: 500,
      timeoutMs: 12000,
    });
    if (groqRes.ok && groqRes.text) {
      try {
        const cleaned = groqRes.text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
        const parsed = JSON.parse(cleaned);
        if (parsed?.transcript && containsOdiaUnicode(parsed.transcript)) {
          return {
            ok: true,
            transcript: String(parsed.transcript).trim(),
            rawTranscript: clean,
            detectedLanguage: parsed.detectedLanguage || 'or',
            targetLanguage: 'or',
            provider: 'odia-transliteration-groq',
          };
        }
      } catch {
        if (containsOdiaUnicode(groqRes.text)) {
          return {
            ok: true,
            transcript: groqRes.text.trim(),
            rawTranscript: clean,
            detectedLanguage: 'or',
            targetLanguage: 'or',
            provider: 'odia-transliteration-groq',
          };
        }
      }
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const model = process.env.GEMINI_CHAT_MODEL?.trim() || GEMINI_CHAT_MODEL;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: `Convert to Odia Unicode script:\n"${clean}"` }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 500,
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      clearTimeout(timer);
      const data = await response.json().catch(() => ({}));
      const raw = (data?.candidates?.[0]?.content?.parts || [])
        .filter((p) => typeof p?.text === 'string' && !p.thought)
        .map((p) => p.text)
        .join('')
        .trim();
      if (raw) {
        try {
          const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim());
          if (parsed?.transcript && containsOdiaUnicode(parsed.transcript)) {
            return {
              ok: true,
              transcript: String(parsed.transcript).trim(),
              rawTranscript: clean,
              detectedLanguage: parsed.detectedLanguage || 'or',
              targetLanguage: 'or',
              provider: `odia-transliteration-gemini`,
            };
          }
        } catch {
          if (containsOdiaUnicode(raw)) {
            return {
              ok: true,
              transcript: raw,
              rawTranscript: clean,
              detectedLanguage: 'or',
              targetLanguage: 'or',
              provider: `odia-transliteration-gemini`,
            };
          }
        }
      }
    } catch {
      clearTimeout(timer);
    }
  }

  return {
    ok: false,
    statusCode: 503,
    code: 'ai_unavailable',
    error: 'Odia script transliteration service is currently unavailable.',
  };
}

async function callBhashiniOdiaAsr({ audioBase64, mimeType }) {
  const apiKey = process.env.BHASHINI_API_KEY?.trim();
  const userId = process.env.BHASHINI_USER_ID?.trim();
  const serviceId =
    process.env.BHASHINI_ASR_SERVICE_ID?.trim() ||
    'ai4bharat/conformer-multilingual-indo_aryan-gpu--t4';
  const inferenceUrl =
    process.env.BHASHINI_INFERENCE_URL?.trim() ||
    'https://dhruva-api.bhashini.gov.in/services/inference/pipeline';

  if (!apiKey) return null;

  const audioFormat = String(mimeType || '').includes('wav') ? 'wav' : 'webm';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: apiKey,
    };
    if (userId) headers.userID = userId;

    const response = await fetch(inferenceUrl, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        pipelineTasks: [
          {
            taskType: 'asr',
            config: {
              language: { sourceLanguage: 'or' },
              serviceId,
              audioFormat,
              samplingRate: 16000,
            },
          },
        ],
        inputData: {
          audio: [{ audioContent: audioBase64 }],
        },
      }),
    });
    clearTimeout(timer);
    if (!response.ok) {
      return {
        ok: false,
        statusCode: response.status === 429 ? 429 : 502,
        code: response.status === 429 ? 'rate_limited' : 'upstream_error',
        error: `BHASHINI ASR error (${response.status}).`,
      };
    }
    const data = await response.json().catch(() => ({}));
    const text = String(data?.pipelineResponse?.[0]?.output?.[0]?.source || '').trim();
    if (!text) {
      return {
        ok: false,
        statusCode: 422,
        code: 'no_speech',
        error: 'No clear Odia speech detected by BHASHINI ASR.',
      };
    }
    if (!containsOdiaUnicode(text)) {
      const converted = await transliterateRomanizedOdiaToUnicode(text);
      if (converted.ok) return { ...converted, provider: 'bhashini+odia-script' };
    }
    return {
      ok: true,
      transcript: text,
      rawTranscript: text,
      detectedLanguage: 'or',
      targetLanguage: 'or',
      provider: 'bhashini-asr-or',
    };
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, statusCode: 504, code: 'timeout', error: 'BHASHINI ASR timed out.' };
    }
    return { ok: false, statusCode: 502, code: 'upstream_error', error: 'BHASHINI ASR unreachable.' };
  }
}

async function callGoogleCloudOdiaAsr({ audioBase64, mimeType }) {
  const apiKey = process.env.GOOGLE_CLOUD_STT_API_KEY?.trim();
  if (!apiKey) return null;

  const isWav = String(mimeType || '').includes('wav');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(
      `https://speech.googleapis.com/v1/speech:recognize?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          config: {
            encoding: isWav ? 'LINEAR16' : 'WEBM_OPUS',
            sampleRateHertz: isWav ? 16000 : 48000,
            languageCode: 'or-IN',
            enableAutomaticPunctuation: true,
          },
          audio: { content: audioBase64 },
        }),
      }
    );
    clearTimeout(timer);
    if (!response.ok) {
      return {
        ok: false,
        statusCode: response.status === 429 ? 429 : 502,
        code: response.status === 429 ? 'rate_limited' : 'upstream_error',
        error: `Google Cloud STT error (${response.status}).`,
      };
    }
    const data = await response.json().catch(() => ({}));
    const text = (data?.results || [])
      .map((r) => r?.alternatives?.[0]?.transcript || '')
      .join(' ')
      .trim();
    if (!text) {
      return {
        ok: false,
        statusCode: 422,
        code: 'no_speech',
        error: 'No clear Odia speech detected.',
      };
    }
    if (!containsOdiaUnicode(text)) {
      const converted = await transliterateRomanizedOdiaToUnicode(text);
      if (converted.ok) return { ...converted, provider: 'google-stt+odia-script' };
    }
    return {
      ok: true,
      transcript: text,
      rawTranscript: text,
      detectedLanguage: 'or',
      targetLanguage: 'or',
      provider: 'google-cloud-stt-or-IN',
    };
  } catch (err) {
    clearTimeout(timer);
    if (err instanceof Error && err.name === 'AbortError') {
      return { ok: false, statusCode: 504, code: 'timeout', error: 'Google Cloud STT timed out.' };
    }
    return { ok: false, statusCode: 502, code: 'upstream_error', error: 'Google Cloud STT unreachable.' };
  }
}

/**
 * Dedicated Odia & Bilingual Speech-to-Text router.
 * - For `targetLanguage === 'or'`:
 *   1. If rawText is provided without Odia Unicode, runs language-aware Romanized Odia -> Unicode transliteration.
 *   2. If audioBase64 is provided, prefers BHASHINI (sourceLanguage: 'or') -> Google Cloud STT ('or-IN') -> Gemini audio STT,
 *      ensuring native Odia Unicode output and never translating Odia to English.
 * - For `targetLanguage === 'en'`: preserves existing English STT behavior.
 */
export async function transcribeWithDedicatedAsr({
  audioBase64,
  mimeType = 'audio/webm',
  rawText,
  targetLanguage = 'en',
}) {
  if (targetLanguage === 'or') {
    if (rawText && !audioBase64) {
      return transliterateRomanizedOdiaToUnicode(rawText);
    }

    if (audioBase64) {
      const bhashiniRes = await callBhashiniOdiaAsr({ audioBase64, mimeType });
      if (bhashiniRes && bhashiniRes.ok) return bhashiniRes;

      const googleRes = await callGoogleCloudOdiaAsr({ audioBase64, mimeType });
      if (googleRes && googleRes.ok) return googleRes;

      // Fallback to Gemini audio transcription with strict Odia Unicode preservation
      const gemRes = await transcribeAndNormalizeVoice({
        audioBase64,
        mimeType,
        rawText,
        targetLanguage: 'or',
      });
      if (gemRes.ok && !containsOdiaUnicode(gemRes.transcript)) {
        const converted = await transliterateRomanizedOdiaToUnicode(gemRes.transcript);
        if (converted.ok) return converted;
      }
      if (!gemRes.ok && (bhashiniRes || googleRes)) {
        return bhashiniRes || googleRes;
      }
      return gemRes;
    }
  }

  return transcribeAndNormalizeVoice({
    audioBase64,
    mimeType,
    rawText,
    targetLanguage,
  });
}
