import { callGroqChat, isGroqConfigured } from './groqClient.mjs';
import { computeRulePriority, getReportSubmissionChannel } from './staffPriorityEngine.mjs';

const GEMINI_ASSISTANT_MODEL =
  process.env.GEMINI_PRIORITY_MODEL || process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';

function containsOdiaScript(text) {
  return /[\u0B00-\u0B7F]/.test(String(text || ''));
}

const VALID_PERSONAL_CATEGORIES = new Set([
  'house_shelter',
  'crop_agriculture',
  'livestock_poultry',
  'missing_person',
  'building',
]);

export function isLegacyMisclassifiedPersonalReport(report) {
  if (!report) return false;
  const channel = getReportSubmissionChannel(report);
  if (channel !== 'personal') return false;
  const cat = String(report.damageCategory || report.category || '').toLowerCase();
  return !VALID_PERSONAL_CATEGORIES.has(cat);
}

function buildEvidenceVerificationSummary(report, missingInformation) {
  const channel = getReportSubmissionChannel(report);
  const category = String(report.category || '').toLowerCase();
  const hasPhotos = Array.isArray(report.evidence) && report.evidence.length > 0;
  const ev = report.evidenceVerification || {};
  const exif = ev.exif || null;
  const locCmp = ev.locationComparison || null;
  const aiAnalysis = ev.aiAnalysis || null;
  const dup = ev.duplicateInfo || null;
  const photoMeta = report.personalLossDetails?.photoEvidenceMeta || null;

  const states = [];
  let imageRelevance = 'not_analyzed';
  if (aiAnalysis?.available) {
    if (aiAnalysis.relevant === true) {
      imageRelevance = 'relevant';
      states.push('Evidence appears relevant');
    } else if (aiAnalysis.relevant === false) {
      imageRelevance = 'mismatch';
      states.push('Possible category mismatch');
    } else {
      imageRelevance = 'uncertain';
      states.push('Manual verification required');
    }
  } else if (hasPhotos) {
    states.push('Manual verification required');
  }

  if (locCmp?.status === 'GPS_MISMATCH') {
    states.push('Location mismatch requires review');
  }

  const exifGpsFound = Boolean(
    exif?.gpsDetected && typeof exif.latitude === 'number' && typeof exif.longitude === 'number'
  );
  if (hasPhotos && !exifGpsFound) {
    states.push('GPS metadata unavailable');
  }

  if (category !== 'missing_person' && (!hasPhotos || missingInformation.length > 0)) {
    if (!hasPhotos) states.push('Supporting evidence missing');
    if (missingInformation.length > 0 && !states.includes('Manual verification required')) {
      states.push('Manual verification required');
    }
  }

  if (dup?.isDuplicate || dup?.possibleDuplicate) {
    if (!states.includes('Manual verification required')) {
      states.push('Manual verification required');
    }
  }

  const pld = report.personalLossDetails || null;
  const supportingDocumentStatus =
    category === 'missing_person'
      ? hasPhotos
        ? 'Optional person photograph attached for private reconnection review.'
        : 'No photograph attached (optional for missing-person reports).'
      : hasPhotos
        ? `${report.evidence.length} damage photograph(s) attached${
            pld?.estimatedArea ? ` • Area: ${pld.estimatedArea}` : ''
          }${pld?.animalCount ? ` • Animals: ${pld.animalCount}` : ''}.`
        : 'Required damage photograph is missing.';

  return {
    legacyMisclassified: isLegacyMisclassifiedPersonalReport(report),
    evidenceStates: Array.from(new Set(states)),
    imageRelevance,
    aiImageSummary: aiAnalysis?.message || null,
    visibleObjects: aiAnalysis?.visibleObjects || null,
    extractedGps: {
      gpsStatus: exif?.gpsStatus || (exifGpsFound ? 'GPS_FOUND' : 'GPS_NOT_FOUND'),
      gpsDetected: exifGpsFound,
      metadataAvailability: exif?.metadataAvailability || (exifGpsFound ? 'metadata_available' : 'metadata_missing'),
      metadataAvailabilityLabel: exif?.metadataAvailabilityLabel || (exifGpsFound ? 'Metadata available' : 'Metadata missing'),
      latitude: exifGpsFound ? exif.latitude : null,
      longitude: exifGpsFound ? exif.longitude : null,
      altitude: typeof exif?.altitude === 'number' ? exif.altitude : null,
      dateTimeOriginal: exif?.dateTimeOriginal || null,
      dateTimeDigitized: exif?.dateTimeDigitized || null,
      capturedAt: exif?.dateTimeOriginal || null,
      make: exif?.make || null,
      model: exif?.model || null,
      deviceGpsFallback:
        !exifGpsFound && typeof photoMeta?.latitude === 'number' && typeof photoMeta?.longitude === 'number'
          ? {
              latitude: photoMeta.latitude,
              longitude: photoMeta.longitude,
              accuracyMeters: photoMeta.gpsAccuracyMeters ?? null,
              source: photoMeta.gpsSource || 'browser_geolocation',
            }
          : null,
    },
    submittedCoordinates:
      typeof report.latitude === 'number' && typeof report.longitude === 'number'
        ? {
            latitude: report.latitude,
            longitude: report.longitude,
            source: photoMeta?.gpsSource || 'report_location',
          }
        : null,
    ocrGpsText:
      aiAnalysis?.ocrGpsText ||
      (typeof aiAnalysis?.structured?.ocrGpsText === 'string' &&
      aiAnalysis.structured.ocrGpsText.trim() &&
      aiAnalysis.structured.ocrGpsText.trim() !== 'null'
        ? aiAnalysis.structured.ocrGpsText.trim()
        : null),
    uploadedAt: report.evidence?.[0]?.uploadedAt || report.submittedAt || null,
    locationComparison: {
      status: locCmp?.status || (exifGpsFound ? 'MANUAL_REVIEW' : 'GPS_UNAVAILABLE'),
      distanceMeters: typeof locCmp?.distanceMeters === 'number' ? locCmp.distanceMeters : null,
      distanceLabel: locCmp?.distanceLabel || null,
    },
    duplicateCheck: {
      isDuplicate: Boolean(dup?.isDuplicate || dup?.possibleDuplicate),
      matchedReferenceId: dup?.matchedReferenceId || null,
    },
    supportingDocumentStatus,
    channel,
  };
}

function buildMissingInfoList(report) {
  const missing = [];
  const desc = String(report.description || '').trim();
  const channel = getReportSubmissionChannel(report);
  const category = String(report.category || '').toLowerCase();

  if (desc.length < 15) {
    missing.push('Detailed situation description is very short');
  }
  if (!report.locationLabel || report.locationLabel === 'Odisha') {
    missing.push('Specific village, GP, block, or landmark location');
  }
  if (typeof report.latitude !== 'number' || typeof report.longitude !== 'number') {
    missing.push('GPS coordinates not captured');
  }
  if (category !== 'missing_person' && (!report.evidence || report.evidence.length === 0)) {
    missing.push(
      channel === 'personal'
        ? 'Required geotagged damage photo evidence'
        : 'Photo evidence (optional for urgent guest reports, helpful for verification)'
    );
  }
  if (category === 'missing_person') {
    const mp = report.missingPersonDetails || {};
    if (!mp.reporterContact) missing.push('Reporter contact phone number');
    if (!mp.identifyingDescription) missing.push('Identifying details or clothing description');
  }
  return missing;
}

function buildEvidenceObservations(report, clusterCount) {
  const obs = [];
  const hasPhoto = Array.isArray(report.evidence) && report.evidence.length > 0;
  const hasGps = typeof report.latitude === 'number' && typeof report.longitude === 'number';
  const ev = report.evidenceVerification;

  if (hasPhoto) {
    obs.push(`${report.evidence.length} photo attachment(s) present for human review.`);
  } else {
    obs.push('No photo attachment submitted.');
  }

  if (hasGps) {
    obs.push(`Location coordinates attached (${report.latitude.toFixed(4)}, ${report.longitude.toFixed(4)}).`);
  } else {
    obs.push('No verified GPS coordinates attached.');
  }

  if (clusterCount > 1) {
    obs.push(`Possible duplicate or clustered incident (${clusterCount} nearby/similar reports).`);
  }

  if (ev?.duplicateInfo?.possibleDuplicate) {
    obs.push('Similar image hash detected in recent submissions — requires manual staff verification.');
  }

  if (ev?.locationComparison?.status === 'MISMATCH') {
    obs.push('Photo EXIF location differs from reported locality — inspect manually.');
  }

  obs.push('Advisory only: AI does not verify image authenticity or replace human review.');
  return obs;
}

function deriveNextAction(report, missing, channel, priorityLevel) {
  if (priorityLevel === 'critical') {
    return channel === 'guest'
      ? 'Verify immediately and coordinate emergency field response / hazard map update.'
      : 'Escalate urgent personal case and contact citizen immediately.';
  }
  if (missing.length >= 2 || (channel === 'personal' && (!report.evidence || report.evidence.length === 0))) {
    return 'Request More Information from citizen before verification.';
  }
  return channel === 'guest'
    ? 'Verify hazard evidence and update Hazard Map status.'
    : 'Review submitted personal loss evidence and update case status.';
}

export function sanitizeSuggestedCategoryForChannel(rawCategory, channel, report) {
  const val = String(rawCategory || '').trim().toLowerCase();
  if (channel !== 'personal') {
    return rawCategory || report.emergencyType || report.damageCategory || report.category || 'other';
  }
  const personalAllowed = ['house_shelter', 'crop_agriculture', 'livestock_poultry', 'missing_person'];
  if (personalAllowed.includes(val)) return val;
  if (val === 'building' || val.includes('house') || val.includes('shelter')) return 'house_shelter';
  if (val.includes('crop') || val.includes('agri')) return 'crop_agriculture';
  if (val.includes('livestock') || val.includes('poultry') || val.includes('animal')) return 'livestock_poultry';
  if (val.includes('missing') || report.category === 'missing_person') return 'missing_person';
  return 'Needs Manual Review (Legacy Category)';
}

function buildRuleFallbackAssistant(report, clusterCount = 1) {
  const channel = getReportSubmissionChannel(report);
  const rule = computeRulePriority(report, clusterCount);
  const rawDesc = String(report.description || '').trim();
  const hasOdia = containsOdiaScript(rawDesc);
  const missingInformation = buildMissingInfoList(report);
  const evidenceObservations = buildEvidenceObservations(report, clusterCount);

  const recommendedRole =
    channel === 'guest'
      ? 'Operations Officer'
      : channel === 'personal'
        ? 'Administrator'
        : 'Manual Review';

  const routingReason =
    channel === 'guest'
      ? 'Submitted via Guest Mode / public emergency channel — route to Staff 1 (Guest & Emergency Report Officer).'
      : 'Submitted by authenticated logged-in citizen — route to Staff 2 (Personal Citizen Case Officer).';

  const summary = rawDesc
    ? hasOdia
      ? `Odia report submitted (${report.category || 'general'}) at ${report.locationLabel || 'Odisha'}. Original Odia text preserved below; live AI translation unavailable.`
      : rawDesc.length > 180
        ? `${rawDesc.slice(0, 177)}...`
        : rawDesc
    : 'No text description provided by citizen.';

  const evidenceVerificationSummary = buildEvidenceVerificationSummary(report, missingInformation);

  return {
    available: false,
    source: 'rules',
    statusLabel: 'Rule-Based Fallback (AI Unavailable)',
    summary,
    englishTranslation: hasOdia
      ? 'Automatic Odia-to-English translation is unavailable because Gemini AI is not connected. Please review the original Odia text.'
      : null,
    suggestedCategory: sanitizeSuggestedCategoryForChannel(
      report.emergencyType || report.damageCategory || report.category || 'other',
      channel,
      report
    ),
    extractedLocation: report.locationLabel || 'Not specified',
    missingInformation,
    suggestedPriority: rule.level,
    priorityReason: rule.explanation,
    recommendedRole,
    routingReason,
    evidenceObservations,
    evidenceVerificationSummary,
    recommendedNextAction: deriveNextAction(report, missingInformation, channel, rule.level),
    confidence: null,
    analyzedAt: new Date().toISOString(),
  };
}

export async function analyzeReportWithAiAssistant(report, clusterCount = 1) {
  const fallback = buildRuleFallbackAssistant(report, clusterCount);
  const channel = getReportSubmissionChannel(report);
  const rawDesc = String(report.description || '').trim();
  const prompt = [
    'You are an AI Report Assistant for Odisha Disaster Connect (Aapada Sathi).',
    'Analyze this citizen disaster report and return ONLY valid JSON with these exact keys:',
    '{',
    '  "summary": "1-2 sentence clear English summary of the report",',
    '  "englishTranslation": "English translation if description is in Odia, otherwise null",',
    '  "suggestedCategory": "short category name",',
    '  "extractedLocation": "location details found in text/fields",',
    '  "missingInformation": ["list of missing important details, empty array if complete"],',
    '  "suggestedPriority": "critical | high | medium | normal",',
    '  "priorityReason": "clear explanation why this priority is suggested",',
    '  "recommendedNextAction": "concrete next step for staff",',
    '  "confidence": 0.0 to 1.0',
    '}',
    'Rules: Never claim an image is genuine or fake. Never downgrade trapped/medical/fire/electric emergencies. Be honest about missing info. For other_urgent emergencies, recommend one of the 8 citizen emergency categories (Trapped Person / Rescue, Fallen Tree / Blocked Road, Fallen Electric Pole, Fire / Gas Hazard, Medical Emergency, Flood, Lightning / Storm, Other Emergency). For personal channel reports, suggestedCategory MUST be ONLY one of: house_shelter, crop_agriculture, livestock_poultry, missing_person — NEVER recommend Fallen Electric Pole or emergency categories for personal reports.',
    `Channel: ${channel}`,
    `Category: ${report.emergencyType || report.category || 'unknown'} (${report.damageCategory || ''})`,
    `Location: ${report.locationLabel || 'Not provided'}`,
    `Has Photo: ${Array.isArray(report.evidence) && report.evidence.length > 0}`,
    `Cluster Count: ${clusterCount}`,
    `Description: ${rawDesc || 'None'}`,
  ].join('\n');

  const formatParsedAssistant = (parsed, source, statusLabel) => {
    const allowedPriorities = ['critical', 'high', 'medium', 'normal'];
    let suggestedPriority = allowedPriorities.includes(String(parsed?.suggestedPriority).toLowerCase())
      ? String(parsed.suggestedPriority).toLowerCase()
      : fallback.suggestedPriority;

    const rank = { critical: 0, high: 1, medium: 2, normal: 3 };
    if (rank[suggestedPriority] > rank[fallback.suggestedPriority]) {
      suggestedPriority = fallback.suggestedPriority;
    }

    return {
      ...fallback,
      available: true,
      source,
      statusLabel,
      summary: String(parsed?.summary || fallback.summary),
      englishTranslation: parsed?.englishTranslation
        ? String(parsed.englishTranslation)
        : fallback.englishTranslation,
      suggestedCategory: sanitizeSuggestedCategoryForChannel(
        parsed?.suggestedCategory || fallback.suggestedCategory,
        channel,
        report
      ),
      extractedLocation: String(parsed?.extractedLocation || fallback.extractedLocation),
      missingInformation: Array.isArray(parsed?.missingInformation)
        ? parsed.missingInformation.map(String)
        : fallback.missingInformation,
      suggestedPriority,
      priorityReason: String(parsed?.priorityReason || fallback.priorityReason),
      recommendedNextAction: String(parsed?.recommendedNextAction || fallback.recommendedNextAction),
      confidence:
        typeof parsed?.confidence === 'number' && parsed.confidence >= 0 && parsed.confidence <= 1
          ? Number(parsed.confidence.toFixed(2))
          : null,
      analyzedAt: new Date().toISOString(),
    };
  };

  // 1. Primary for Staff AI: Groq
  if (isGroqConfigured()) {
    const groqRes = await callGroqChat({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      maxTokens: 1200,
      timeoutMs: 12000,
      jsonMode: true,
    });
    if (groqRes.ok) {
      try {
        const parsed = JSON.parse(groqRes.content);
        return formatParsedAssistant(parsed, 'groq', `AI Report Assistant (Groq • ${groqRes.model})`);
      } catch {
        // Fall through to Gemini fallback
      }
    }
  }

  // 2. Fallback: Gemini
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return fallback;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_ASSISTANT_MODEL)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
    clearTimeout(timer);
    if (!resp.ok) return fallback;
    const json = await resp.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return fallback;
    const parsed = JSON.parse(text);
    return formatParsedAssistant(parsed, 'gemini', 'AI Report Assistant (Gemini)');
  } catch {
    return fallback;
  }
}
