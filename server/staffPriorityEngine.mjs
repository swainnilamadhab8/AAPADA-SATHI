import { callGroqChat, isGroqConfigured } from './groqClient.mjs';

const GEMINI_PRIORITY_MODEL = process.env.GEMINI_PRIORITY_MODEL || process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';

export const PRIORITY_LEVELS = ['critical', 'high', 'medium', 'normal'];

export const PRIORITY_RANK = {
  critical: 0,
  high: 1,
  medium: 2,
  normal: 3,
};

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'near', 'here', 'there',
  'have', 'has', 'are', 'was', 'were', 'been', 'being', 'into', 'onto', 'over',
  'under', 'report', 'reported', 'damage', 'odisha', 'please', 'help', 'need',
  'needs', 'area', 'village', 'district', 'block', 'road', 'main', 'very',
]);

export function getReportSubmissionChannel(report) {
  if (!report || !report.ownerId || report.ownerId === 'guest') {
    return 'guest';
  }
  return 'personal';
}

export function classifyIncomingReport(report) {
  if (!report) {
    return {
      code: 'public_damage',
      label: 'Public damage reports',
      assignedStaffRole: 'Operations Officer',
    };
  }
  const cat = String(report.category || '').toLowerCase();
  const channel = getReportSubmissionChannel(report);
  if (cat === 'missing_person' || report.missingPersonDetails) {
    return {
      code: 'missing_family_member',
      label: 'Missing family member complaints',
      assignedStaffRole: 'Administrator',
    };
  }
  if (cat === 'emergency' || cat === 'assistance' || report.emergencyType) {
    return {
      code: 'emergency_assistance',
      label: 'Emergency assistance',
      assignedStaffRole: 'Operations Officer',
    };
  }
  if (channel === 'personal' || cat === 'relief' || report.personalLossDetails) {
    return {
      code: 'personal_damage_relief',
      label: 'Personal damage and relief applications',
      assignedStaffRole: 'Administrator',
    };
  }
  return {
    code: 'public_damage',
    label: 'Public damage reports',
    assignedStaffRole: 'Operations Officer',
  };
}

export function isResolvedStatus(status) {
  const s = String(status || '').toLowerCase();
  return s === 'resolved' || s === 'rejected' || s === 'closed' || s === 'referred_to_authority';
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function jaccardSimilarity(tokensA, tokensB) {
  if (!tokensA.length || !tokensB.length) return 0;
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function extractReportText(report) {
  const mp = report.missingPersonDetails || {};
  return [
    report.category,
    report.damageCategory,
    report.emergencyType,
    report.shelterIssue,
    report.title,
    report.description,
    report.severity,
    mp.circumstances,
    mp.identifyingDescription,
    mp.identifyingMarks,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function computeRulePriority(report, clusterSize = 1) {
  const rawText = extractReportText(report);
  // Strip explicit negations such as "no immediate danger" or "without life threat"
  const text = rawText.replace(
    /\b(no|not|without|none)\s+(immediate\s+danger|danger\s+to\s+life|life[\s-]?threat|immediate\s+threat|medical\s+emergency|trapped|stranded)\b/gi,
    ' '
  );
  const category = String(report.category || '').toLowerCase();
  const emergencyType = String(report.emergencyType || '').toLowerCase();
  const damageCategory = String(report.damageCategory || '').toLowerCase();
  const severity = String(report.severity || '').toLowerCase();
  const peopleAffected = Number(report.peopleAffected || 0);
  const descOnly = String(report.description || '').trim();
  const factors = [];
  const urgencyIndicators = [];

  const isSelectedTrapped = emergencyType === 'trapped_rescue';
  const isSelectedMedical = emergencyType === 'medical_emergency';
  const isSelectedFire = emergencyType === 'fire_hazard';
  const isSelectedFlood = emergencyType === 'flood_water';
  const isSelectedElectric = emergencyType === 'electric_hazard' || damageCategory === 'electric_pole';
  const isSelectedLightning = emergencyType === 'lightning_storm';
  const isSelectedRoadBlocked = emergencyType === 'road_blocked' || damageCategory === 'tree' || damageCategory === 'road';
  const isPersonalLossMedium =
    damageCategory === 'house_shelter' ||
    damageCategory === 'crop_agriculture' ||
    damageCategory === 'livestock_poultry' ||
    category === 'house_shelter' ||
    category === 'crop_agriculture' ||
    category === 'livestock_poultry';

  const hasMedicalCritical =
    isSelectedMedical ||
    /\b(medical emergency|heart attack|stroke|unconscious|not breathing|difficulty breathing|heavy bleeding|severe bleeding|snake\s*bite|ambulance|critical injury|life[\s-]?threat|dying|collapsed person|urgent medical)\b/i.test(
      text
    );
  const hasTrappedOrStranded =
    isSelectedTrapped ||
    /\b(trapped|stranded|stuck on roof|rooftop|swept away|drowning|submerged|under debris|buried|cannot move|unable to move|rescue needed|need rescue|cut off by flood|dangerous flood)\b/i.test(
      text
    );
  const hasImmediateLifeDanger =
    /\b(immediate danger|danger to life|gas leak|explosion|fire spreading|building collapsed with|people inside|electrocution|sparking wire on house)\b/i.test(
      text
    );

  if (hasMedicalCritical) {
    factors.push('reported_medical_emergency');
    urgencyIndicators.push('Medical assistance requested');
  }
  if (hasTrappedOrStranded) {
    factors.push('person_trapped_or_stranded');
    urgencyIndicators.push('Person trapped or stranded in flood/hazard');
  }
  if (hasImmediateLifeDanger) {
    factors.push('immediate_danger_to_life');
    urgencyIndicators.push('Immediate danger to life or safety');
  }

  const nowIso = new Date().toISOString();

  if (
    hasMedicalCritical ||
    hasTrappedOrStranded ||
    hasImmediateLifeDanger ||
    (category === 'emergency' && /\b(medical|trapped|stranded|fire|rescue)\b/i.test(text))
  ) {
    let explanation = 'Possible immediate danger reported. Requires urgent human review.';
    if (hasMedicalCritical) {
      explanation = 'Possible immediate medical emergency reported. Requires urgent human review.';
    } else if (hasTrappedOrStranded) {
      explanation = 'Person reported trapped or stranded in dangerous conditions. Requires urgent human review.';
    }
    return {
      level: 'critical',
      priority: 'CRITICAL',
      reason: explanation,
      explanation,
      urgencyIndicators: urgencyIndicators.length ? urgencyIndicators : ['Emergency situation reported'],
      requiresHumanReview: true,
      insufficientInformation: false,
      summary: `${report.title || 'Citizen report'}: ${explanation}`,
      confidence: null,
      factors,
      source: 'rules',
      sourceLabel: 'Rule-based assessment',
      evaluatedAt: nowIso,
    };
  }

  const hasVulnerablePerson =
    /\b(elderly|senior citizen|old age|aged person|pregnant|expectant mother|infant|baby|newborn|child|children|disabled|disability|wheelchair|mobility assistance|bedridden)\b/i.test(
      text
    );
  const hasSupplyShortage =
    /\b(food shortage|no food|hungry|starving|drinking water|no water|water shortage|medicine shortage|oxygen|infant milk)\b/i.test(
      text
    );
  const hasShelterSafetyIssue =
    /\b(shelter.*(unsafe|overcrowd|leak|no power|no water|collapse|sanitation|toilet|security)|overcrowded shelter|unsafe shelter)\b/i.test(
      text
    ) || category === 'shelter_complaint';
  const hasPublicHazardInfra =
    isSelectedFire ||
    isSelectedFlood ||
    isSelectedElectric ||
    isSelectedLightning ||
    /\b(live wire|fallen electric pole|electric pole|transformer|bridge collapse|bridge damage|wall collapse|roof collapse|highway blocked|main road cut)\b/i.test(
      text
    );
  const isSevere =
    severity === 'severe' ||
    severity === 'high' ||
    severity === 'critical' ||
    /\b(severe|serious house|serious damage|heavy flood|waist deep|chest deep|major damage|completely destroyed|washed away)\b/i.test(
      text
    );

  if (hasVulnerablePerson) {
    factors.push('vulnerable_person_assistance');
    urgencyIndicators.push('Vulnerable person needing assistance');
  }
  if (hasSupplyShortage) {
    factors.push('essential_supply_shortage');
    urgencyIndicators.push('Food or drinking water shortage');
  }
  if (hasShelterSafetyIssue) {
    factors.push('shelter_safety_or_complaint');
    urgencyIndicators.push('Shelter safety or essential facility issue');
  }
  if (hasPublicHazardInfra) {
    factors.push('public_safety_infrastructure_hazard');
    urgencyIndicators.push('Public safety infrastructure hazard');
  }
  if (isSevere) {
    factors.push('severe_damage_reported');
    urgencyIndicators.push('Serious structural or flood damage');
  }
  if (peopleAffected >= 5) {
    factors.push('multiple_people_affected');
    urgencyIndicators.push(`${peopleAffected} people affected`);
  }
  if (clusterSize >= 3) {
    factors.push('repeated_incident_cluster');
    urgencyIndicators.push(`${clusterSize} related reports in area`);
  }
  if (category === 'missing_person') {
    factors.push('missing_person_case');
    urgencyIndicators.push('Missing person reported');
  }

  if (
    category === 'missing_person' ||
    hasVulnerablePerson ||
    hasSupplyShortage ||
    hasPublicHazardInfra ||
    isSevere ||
    peopleAffected >= 5 ||
    (category === 'shelter_complaint' && /\b(unsafe|no water|no food|medical|overcrowd|leak|power)\b/i.test(text)) ||
    clusterSize >= 3
  ) {
    let explanation = 'Serious situation and assistance required.';
    if (category === 'missing_person') {
      explanation = 'Missing-person report requiring prompt verification and follow-up.';
    } else if (hasVulnerablePerson) {
      explanation = 'Situation reported involving a person needing special or mobility assistance.';
    } else if (hasSupplyShortage) {
      explanation = 'Urgent food or drinking water shortage reported. Needs prompt coordination.';
    } else if (hasPublicHazardInfra) {
      explanation = 'Public safety hazard reported (electrical or major access obstruction).';
    } else if (hasShelterSafetyIssue) {
      explanation = 'Shelter safety or essential facility problem reported. Needs prompt review.';
    } else if (clusterSize >= 3) {
      explanation = `Part of ${clusterSize} related reports in the same area. Needs prompt review.`;
    } else if (isSevere) {
      explanation = 'Serious damage and assistance required; no immediate life threat stated.';
    }
    return {
      level: 'high',
      priority: 'HIGH',
      reason: explanation,
      explanation,
      urgencyIndicators,
      requiresHumanReview: true,
      insufficientInformation: false,
      summary: `${report.title || 'Citizen report'}: ${explanation}`,
      confidence: null,
      factors,
      source: 'rules',
      sourceLabel: 'Rule-based assessment',
      evaluatedAt: nowIso,
    };
  }

  if (isSelectedRoadBlocked || emergencyType === 'other_urgent' || isPersonalLossMedium) {
    const explanation = isSelectedRoadBlocked
      ? 'Fallen tree or road obstruction reported without immediate life danger.'
      : isPersonalLossMedium
        ? 'Personal disaster loss report (house, crop, or livestock) requiring officer verification.'
        : 'Emergency report submitted; review details and verify local impact.';
    return {
      level: 'medium',
      priority: 'MEDIUM',
      reason: explanation,
      explanation,
      urgencyIndicators: isSelectedRoadBlocked
        ? ['Road obstruction reported']
        : isPersonalLossMedium
          ? ['Personal loss verification']
          : ['Requires staff verification'],
      requiresHumanReview: true,
      insufficientInformation: false,
      summary: `${report.title || 'Citizen report'}: ${explanation}`,
      confidence: null,
      factors: [
        isSelectedRoadBlocked
          ? 'road_blocked'
          : isPersonalLossMedium
            ? 'personal_loss_report'
            : 'other_urgent',
      ],
      source: 'rules',
      sourceLabel: 'Rule-based assessment',
      evaluatedAt: nowIso,
    };
  }

  const isMinor =
    severity === 'minor' ||
    severity === 'low' ||
    /\b(minor|small crack|tree branch|fallen branch|fallen tree|routine|information|feedback|broken fence|street light)\b/i.test(
      text
    );

  if (isMinor && !/\b(flood|collapse|blocked|urgent)\b/i.test(text)) {
    const explanation = 'Routine damage report without a stated immediate threat.';
    return {
      level: 'normal',
      priority: 'NORMAL',
      reason: explanation,
      explanation,
      urgencyIndicators: [],
      requiresHumanReview: true,
      insufficientInformation: false,
      summary: `${report.title || 'Citizen report'}: ${explanation}`,
      confidence: null,
      factors: ['minor_or_routine_report'],
      source: 'rules',
      sourceLabel: 'Rule-based assessment',
      evaluatedAt: nowIso,
    };
  }

  // Detect unclear / insufficient description
  const tokenCount = tokenize(descOnly).length;
  const isUnclear = descOnly.length < 15 || tokenCount < 2;
  if (isUnclear && category !== 'damage') {
    const explanation = 'Report contains limited details; human review needed to assess urgency.';
    return {
      level: 'medium',
      priority: 'MEDIUM',
      reason: explanation,
      explanation,
      urgencyIndicators: ['Insufficient description details'],
      requiresHumanReview: true,
      insufficientInformation: true,
      summary: `${report.title || 'Citizen report'}: Unclear description; staff review needed.`,
      confidence: null,
      factors: ['insufficient_information'],
      source: 'rules',
      sourceLabel: 'Rule-based assessment',
      evaluatedAt: nowIso,
    };
  }

  if (
    category === 'damage' ||
    category === 'shelter_complaint' ||
    /\b(damage|waterlogging|crack|leak|flood|road|crop)\b/i.test(text)
  ) {
    const explanation = 'Damage reported; no immediate threat described.';
    return {
      level: 'medium',
      priority: 'MEDIUM',
      reason: explanation,
      explanation,
      urgencyIndicators: isUnclear ? ['Limited description details'] : ['Moderate damage or facility issue'],
      requiresHumanReview: true,
      insufficientInformation: isUnclear,
      summary: `${report.title || 'Citizen report'}: ${explanation}`,
      confidence: null,
      factors: isUnclear ? ['moderate_damage_or_issue', 'insufficient_information'] : ['moderate_damage_or_issue'],
      source: 'rules',
      sourceLabel: 'Rule-based assessment',
      evaluatedAt: nowIso,
    };
  }

  const explanation = 'Routine report without an urgent situation described.';
  return {
    level: 'normal',
    priority: 'NORMAL',
    reason: explanation,
    explanation,
    urgencyIndicators: isUnclear ? ['Insufficient description details'] : [],
    requiresHumanReview: true,
    insufficientInformation: isUnclear,
    summary: `${report.title || 'Citizen report'}: ${explanation}`,
    confidence: null,
    factors: isUnclear ? ['general_submission', 'insufficient_information'] : ['general_submission'],
    source: 'rules',
    sourceLabel: 'Rule-based assessment',
    evaluatedAt: nowIso,
  };
}

export async function assessReportPriorityWithGemini(report, clusterSize = 1) {
  const baseline = computeRulePriority(report, clusterSize);
  const prompt = [
    'You are an emergency triage assistant for Odisha Disaster Connect.',
    'Assess the urgency priority of this citizen report using ONLY the explicit facts provided.',
    'Do NOT infer medical conditions, age, pregnancy, disability, or vulnerability if not explicitly stated.',
    'Do NOT approve relief, dispatch teams, or close cases.',
    'Priority levels:',
    '- CRITICAL: potential immediate threat to life, medical emergency, person trapped/stranded in dangerous flood/collapse, active fire/electrocution threat.',
    '- HIGH: serious situation needing prompt assistance, serious damage, explicitly stated vulnerable person, urgent food/water shortage, shelter safety issue, missing person, or major public hazard.',
    '- MEDIUM: significant property/road/shelter issue without immediate threat to life, or unclear description needing human review.',
    '- NORMAL: routine report or minor damage without stated immediate threat.',
    'Respond ONLY with JSON:',
    '{"priority":"CRITICAL|HIGH|MEDIUM|NORMAL","reason":"short plain-language sentence under 140 chars","urgencyIndicators":["indicator"],"requiresHumanReview":true,"insufficientInformation":false,"summary":"concise staff-facing summary","confidence":0.85}',
    'Set confidence to null if unsure. Do not fabricate indicators.',
    JSON.stringify({
      category: report.category,
      damageCategory: report.damageCategory || null,
      title: report.title || '',
      description: report.description || '',
      severity: report.severity || null,
      peopleAffected: report.peopleAffected || null,
      locationLabel: report.locationLabel || 'Odisha',
      submittedAt: report.submittedAt,
      relatedReportsInArea: clusterSize,
    }),
  ].join('\n');

  const formatPriorityResult = (parsed, source) => {
    const rawPriority = String(parsed?.priority || '').trim().toLowerCase();
    const level = PRIORITY_LEVELS.includes(rawPriority) ? rawPriority : null;
    const reason = String(parsed?.reason || parsed?.explanation || '').trim().slice(0, 180);
    if (!level || !reason) return null;

    // Safety floor: never let AI downgrade a rule-detected CRITICAL life-safety report to medium/normal
    const finalLevel =
      baseline.level === 'critical' && PRIORITY_RANK[level] > PRIORITY_RANK.high
        ? 'critical'
        : level;
    const finalReason = finalLevel !== level ? baseline.reason : reason;
    const confidence =
      typeof parsed?.confidence === 'number' &&
      Number.isFinite(parsed.confidence) &&
      parsed.confidence >= 0 &&
      parsed.confidence <= 1
        ? Number(parsed.confidence.toFixed(2))
        : null;
    const urgencyIndicators = Array.isArray(parsed?.urgencyIndicators)
      ? parsed.urgencyIndicators.slice(0, 6).map((x) => String(x).trim().slice(0, 80)).filter(Boolean)
      : baseline.urgencyIndicators;

    return {
      level: finalLevel,
      priority: finalLevel.toUpperCase(),
      reason: finalReason,
      explanation: finalReason,
      urgencyIndicators,
      // Always enforce human review regardless of model output
      requiresHumanReview: true,
      insufficientInformation:
        typeof parsed?.insufficientInformation === 'boolean'
          ? parsed.insufficientInformation
          : baseline.insufficientInformation,
      summary:
        typeof parsed?.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim().slice(0, 200)
          : baseline.summary,
      confidence,
      factors: Array.isArray(parsed?.factors)
        ? parsed.factors.slice(0, 5).map((f) => String(f).slice(0, 48))
        : baseline.factors,
      source,
      sourceLabel: 'AI assessment',
      evaluatedAt: new Date().toISOString(),
    };
  };

  // 1. Primary for Staff AI: Groq
  if (isGroqConfigured()) {
    const groqRes = await callGroqChat({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      maxTokens: 1000,
      timeoutMs: 12000,
      jsonMode: true,
    });
    if (groqRes.ok) {
      try {
        const formatted = formatPriorityResult(JSON.parse(groqRes.content), 'groq');
        if (formatted) return formatted;
      } catch {
        // Fall through to Gemini fallback
      }
    }
  }

  // 2. Fallback: Gemini
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return baseline;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_PRIORITY_MODEL)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 280,
            responseMimeType: 'application/json',
          },
        }),
        signal: controller.signal,
      }
    );

    if (!res.ok) return baseline;
    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const formatted = formatPriorityResult(JSON.parse(rawText), 'gemini');
    return formatted || baseline;
  } catch {
    return baseline;
  } finally {
    clearTimeout(timer);
  }
}

export function getEffectivePriority(report, clusterSize = 1) {
  const rawAi =
    report?.aiPriority && PRIORITY_LEVELS.includes(report.aiPriority.level)
      ? report.aiPriority
      : computeRulePriority(report, clusterSize);
  const sourceLabel =
    rawAi.sourceLabel ||
    (rawAi.source === 'gemini' ? 'AI assessment' : 'Rule-based assessment');
  const aiPriority = {
    ...rawAi,
    priority: rawAi.priority || rawAi.level.toUpperCase(),
    reason: rawAi.reason || rawAi.explanation || '',
    explanation: rawAi.explanation || rawAi.reason || '',
    sourceLabel,
    urgencyIndicators: Array.isArray(rawAi.urgencyIndicators) ? rawAi.urgencyIndicators : [],
    requiresHumanReview: true,
    insufficientInformation: Boolean(rawAi.insufficientInformation),
    summary: rawAi.summary || `${report?.title || 'Citizen report'}: ${rawAi.reason || rawAi.explanation || ''}`,
    confidence: typeof rawAi.confidence === 'number' ? rawAi.confidence : null,
  };
  const override = report?.staffPriorityOverride;
  const staffPriorityVal =
    override && PRIORITY_LEVELS.includes(override.priority)
      ? override.priority
      : report?.staffPriority && PRIORITY_LEVELS.includes(String(report.staffPriority).toLowerCase())
        ? String(report.staffPriority).toLowerCase()
        : null;
  const effectiveLevel = staffPriorityVal || aiPriority.level;

  return {
    effectivePriority: effectiveLevel,
    aiPriority,
    staffPriorityOverride: override || null,
  };
}

export function applyAiPriorityToReport(report, aiResult) {
  if (!report || !aiResult) return report;
  report.aiPriority = aiResult;
  report.aiPriorityReason = aiResult.reason || aiResult.explanation || '';
  report.aiPrioritySource =
    aiResult.sourceLabel ||
    (aiResult.source === 'gemini' ? 'AI assessment' : 'Rule-based assessment');
  report.aiAnalyzedAt = aiResult.evaluatedAt || new Date().toISOString();
  if (typeof aiResult.confidence === 'number') {
    report.aiPriorityConfidence = aiResult.confidence;
  } else {
    delete report.aiPriorityConfidence;
  }
  return report;
}

export function ensureReportsHavePriority(db) {
  if (!db || !Array.isArray(db.reports)) return false;
  let changed = false;
  for (const r of db.reports) {
    if (!r.aiPriority || !r.aiPrioritySource) {
      const rule = computeRulePriority(r, 1);
      applyAiPriorityToReport(r, rule);
      changed = true;
    }
  }
  return changed;
}

export function sortReportsByPriority(reports) {
  return [...reports].sort((a, b) => {
    const aResolved = isResolvedStatus(a.status) ? 1 : 0;
    const bResolved = isResolvedStatus(b.status) ? 1 : 0;
    if (aResolved !== bResolved) return aResolved - bResolved;

    const aRank = PRIORITY_RANK[a.effectivePriority || 'normal'] ?? 3;
    const bRank = PRIORITY_RANK[b.effectivePriority || 'normal'] ?? 3;
    if (aRank !== bRank) return aRank - bRank;

    // Within same priority, newest pending reports first
    const aTime = new Date(a.submittedAt || 0).getTime();
    const bTime = new Date(b.submittedAt || 0).getTime();
    return bTime - aTime;
  });
}

function compatibleCategory(a, b) {
  const catA = String(a.damageCategory || a.category || '').toLowerCase();
  const catB = String(b.damageCategory || b.category || '').toLowerCase();
  if (catA === catB) return true;
  if (String(a.category || '').toLowerCase() === String(b.category || '').toLowerCase()) {
    return true;
  }
  return false;
}

function areReportsRelated(a, b) {
  if (!compatibleCategory(a, b)) return false;

  const tA = new Date(a.submittedAt || 0).getTime();
  const tB = new Date(b.submittedAt || 0).getTime();
  if (Math.abs(tA - tB) > 72 * 60 * 60 * 1000) return false;

  const hashA = a.evidenceVerification?.duplicateInfo?.matchedHash || a.evidence?.[0]?.hash;
  const hashB = b.evidenceVerification?.duplicateInfo?.matchedHash || b.evidence?.[0]?.hash;
  if (hashA && hashB && hashA === hashB) return true;

  const hasCoordsA = typeof a.latitude === 'number' && typeof a.longitude === 'number';
  const hasCoordsB = typeof b.latitude === 'number' && typeof b.longitude === 'number';
  if (hasCoordsA && hasCoordsB) {
    const dist = haversineMeters(a.latitude, a.longitude, b.latitude, b.longitude);
    if (dist <= 1500) return true;
  }

  const locA = String(a.locationLabel || '').trim().toLowerCase();
  const locB = String(b.locationLabel || '').trim().toLowerCase();
  const sameSpecificLoc =
    Boolean(locA && locB) &&
    locA !== 'odisha' &&
    locB !== 'odisha' &&
    (locA === locB || locA.includes(locB) || locB.includes(locA));

  const sim = jaccardSimilarity(
    tokenize(`${a.title || ''} ${a.description || ''}`),
    tokenize(`${b.title || ''} ${b.description || ''}`)
  );

  if (sameSpecificLoc && sim >= 0.2) return true;
  if (sim >= 0.48 && (locA === locB || !hasCoordsA || !hasCoordsB)) return true;

  return false;
}

export function computeIncidentClusters(reports) {
  const active = (reports || []).filter((r) => !isResolvedStatus(r.status));
  const visited = new Set();
  const clusters = [];

  for (let i = 0; i < active.length; i++) {
    const seed = active[i];
    if (visited.has(seed.id)) continue;
    const queue = [seed];
    const group = [];
    visited.add(seed.id);

    while (queue.length > 0) {
      const current = queue.shift();
      group.push(current);
      for (let j = 0; j < active.length; j++) {
        const candidate = active[j];
        if (visited.has(candidate.id)) continue;
        if (areReportsRelated(current, candidate)) {
          visited.add(candidate.id);
          queue.push(candidate);
        }
      }
    }

    if (group.length >= 2) {
      const enriched = group.map((r) => {
        const pr = getEffectivePriority(r, group.length);
        return { ...r, ...pr };
      });
      const sorted = sortReportsByPriority(enriched);
      const highestPriority = sorted[0]?.effectivePriority || 'medium';
      const coords = group.filter(
        (r) => typeof r.latitude === 'number' && typeof r.longitude === 'number'
      );
      const avgLat = coords.length
        ? Number((coords.reduce((s, r) => s + r.latitude, 0) / coords.length).toFixed(5))
        : null;
      const avgLng = coords.length
        ? Number((coords.reduce((s, r) => s + r.longitude, 0) / coords.length).toFixed(5))
        : null;

      const primaryCat =
        group[0].damageCategory || group[0].category || 'incident';
      const prettyCat = String(primaryCat)
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const primaryLoc =
        group.find((r) => r.locationLabel && r.locationLabel !== 'Odisha')?.locationLabel ||
        group[0].locationLabel ||
        'Odisha';
      const latestSubmittedAt = [...group]
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())[0]
        .submittedAt;

      clusters.push({
        clusterId: `cluster-${sorted[0].id}`,
        title: `Possible ${prettyCat} Incident — ${group.length} related reports`,
        category: group[0].category,
        damageCategory: group[0].damageCategory || null,
        locationLabel: primaryLoc,
        latitude: avgLat,
        longitude: avgLng,
        reportCount: group.length,
        reportIds: sorted.map((r) => r.id),
        highestPriority,
        latestSubmittedAt,
        summary: `${group.length} citizen reports near ${primaryLoc} describe similar ${prettyCat.toLowerCase()} issues. Original reports remain separate for verification.`,
      });
    }
  }

  return clusters.sort(
    (a, b) =>
      (PRIORITY_RANK[a.highestPriority] ?? 3) - (PRIORITY_RANK[b.highestPriority] ?? 3) ||
      b.reportCount - a.reportCount
  );
}
