import exifr from 'exifr';

const AI_PROVENANCE_PATTERNS = [
  'trainedalgorithmicmedia',
  'compositewithtrainedalgorithmicmedia',
  'midjourney',
  'dall-e',
  'dall·e',
  'stable diffusion',
  'adobe firefly',
  'google imagen',
  'made with google ai',
  'bing image creator',
  'leonardo.ai',
];

/**
 * Deterministic, free local check for explicit C2PA / IPTC DigitalSourceType / XMP AI provenance.
 */
async function checkAiProvenanceMetadata(buffer) {
  const indicators = [];
  try {
    const parsed = await exifr.parse(buffer, {
      xmp: true,
      iptc: true,
      tiff: true,
      exif: true,
      icc: false,
    });
    if (parsed && typeof parsed === 'object') {
      const fieldsToCheck = [
        parsed.DigitalSourceType,
        parsed.Software,
        parsed.CreatorTool,
        parsed.Credit,
        parsed.ImageDescription,
        parsed.Description,
        parsed.HistorySoftwareAgent,
      ]
        .filter(Boolean)
        .map((v) => String(v).toLowerCase());

      for (const val of fieldsToCheck) {
        for (const pat of AI_PROVENANCE_PATTERNS) {
          if (val.includes(pat)) {
            indicators.push(`Provenance metadata indicates: ${pat}`);
          }
        }
      }
    }
  } catch {
    // Ignore metadata parse issues here; EXIF module handles GPS/metadata errors
  }

  try {
    const head = buffer.slice(0, Math.min(buffer.length, 131072)).toString('latin1').toLowerCase();
    if (head.includes('c2pa') && head.includes('trainedalgorithmicmedia')) {
      indicators.push('C2PA Content Credentials declare trainedAlgorithmicMedia');
    }
  } catch {
    // Ignore
  }

  return Array.from(new Set(indicators));
}

/**
 * Optional locally hosted open-source AI-image detector (e.g. local ONNX/Transformers server).
 * Requires no paid API subscription or external cloud credentials.
 */
async function callLocalOpenSourceDetector({ buffer, mimeType }) {
  const url = process.env.LOCAL_AI_DETECTOR_URL?.trim();
  if (!url) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    Number(process.env.LOCAL_AI_DETECTOR_TIMEOUT_MS || 15000)
  );

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': mimeType || 'application/octet-stream' },
      signal: controller.signal,
      body: buffer,
    });
    if (!res.ok) {
      return {
        status: 'ANALYSIS_UNAVAILABLE',
        probability: null,
        score: null,
        category: 'unavailable',
        provider: 'local-opensource-model',
        indicators: [],
        error: `Local detector HTTP ${res.status}`,
        message: 'AI image detection is unavailable. Other photo verification checks are still active.',
      };
    }

    const data = await res.json().catch(() => null);
    let probability = null;
    if (Array.isArray(data)) {
      const aiEntry = data.find((d) =>
        /ai|artificial|fake|generated|synthetic/i.test(String(d?.label || ''))
      );
      if (typeof aiEntry?.score === 'number') probability = aiEntry.score;
    } else if (typeof data?.aiGeneratedScore === 'number') {
      probability = data.aiGeneratedScore;
    }

    if (typeof probability !== 'number' || !Number.isFinite(probability)) {
      return {
        status: 'ANALYSIS_UNAVAILABLE',
        probability: null,
        score: null,
        category: 'unavailable',
        provider: 'local-opensource-model',
        indicators: [],
        message: 'AI image detection is unavailable. Other photo verification checks are still active.',
      };
    }

    if (probability >= 0.7) {
      return {
        status: 'AI_GENERATION_SUSPECTED',
        probability,
        score: probability,
        category: 'ai_generated_suspected',
        provider: 'local-opensource-model',
        indicators: [`Local model score: ${Math.round(probability * 100)}%`],
        message: 'Local open-source model detected signals of possible AI generation.',
      };
    }
    if (probability >= 0.35) {
      return {
        status: 'INCONCLUSIVE',
        probability,
        score: probability,
        category: 'inconclusive',
        provider: 'local-opensource-model',
        indicators: [`Borderline local model score: ${Math.round(probability * 100)}%`],
        message: 'Local AI-image detector returned an inconclusive score.',
      };
    }
    return {
      status: 'NO_SIGNALS_DETECTED',
      probability,
      score: probability,
      category: 'no_signals_detected',
      provider: 'local-opensource-model',
      indicators: [],
      message: 'No AI-generation signals detected. This does not guarantee that the photo is authentic.',
    };
  } catch {
    return {
      status: 'ANALYSIS_UNAVAILABLE',
      probability: null,
      score: null,
      category: 'unavailable',
      provider: 'local-opensource-model',
      indicators: [],
      message: 'AI image detection is unavailable. Other photo verification checks are still active.',
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Cost-free AI-Generated Image Assessment.
 * Uses local C2PA/IPTC provenance inspection and optional local open-source model.
 * Never calls Sightengine or paid APIs, and never fabricates scores.
 */
export async function assessAiImageAuthenticity({ buffer, mimeType }) {
  const provenanceIndicators = await checkAiProvenanceMetadata(buffer);
  if (provenanceIndicators.length > 0) {
    return {
      status: 'AI_GENERATION_SUSPECTED',
      probability: null,
      score: null,
      category: 'ai_generated_suspected',
      provider: 'c2pa-provenance',
      indicators: provenanceIndicators,
      message: 'Image metadata / Content Credentials indicate synthetic or AI-assisted generation.',
    };
  }

  const localModelRes = await callLocalOpenSourceDetector({ buffer, mimeType });
  if (localModelRes) {
    return localModelRes;
  }

  return {
    status: 'ANALYSIS_UNAVAILABLE',
    probability: null,
    score: null,
    category: 'unavailable',
    provider: 'none',
    indicators: [],
    message: 'AI image detection is unavailable. Other photo verification checks are still active.',
  };
}
