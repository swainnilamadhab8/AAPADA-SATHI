import { callGroqChat, isGroqConfigured } from './groqClient.mjs';
import {
  PRIORITY_RANK,
  getEffectivePriority,
  getReportSubmissionChannel,
  isResolvedStatus,
  sortReportsByPriority,
} from './staffPriorityEngine.mjs';

const GEMINI_BRIEF_MODEL =
  process.env.GEMINI_BRIEF_MODEL || process.env.GEMINI_CHAT_MODEL || 'gemini-3.5-flash-lite';

function normalizeCategoryLabel(r) {
  const raw = String(r.damageCategory || r.category || 'other').toLowerCase();
  if (raw === 'flood_waterlogging' || raw === 'flood' || raw === 'flood_water') return 'Flooding';
  if (raw === 'house_damage') return 'House Damage';
  if (raw === 'road_damage') return 'Road Damage';
  if (raw === 'tree_damage' || raw === 'fallen_tree') return 'Tree Damage';
  if (raw === 'electric_hazard' || raw === 'electric_pole') return 'Electric Pole Damage';
  if (raw === 'shelter_complaint') return 'Shelter Issues';
  if (raw === 'medical_emergency') return 'Medical Emergency';
  if (raw === 'fire_hazard') return 'Fire Hazard';
  if (raw === 'missing_person') return 'Missing Persons';
  if (raw === 'emergency') return 'Emergency';
  if (raw === 'damage') return 'General Damage';
  return 'Other';
}

export function computeSituationOverview(
  allowedReports,
  hydratedClusters,
  filters = {},
  role = 'Operations Officer'
) {
  const now = Date.now();
  const dateRange = String(filters.dateRange || 'all'); // 'today' | '7d' | '30d' | 'all'
  const categoryFilter = String(filters.category || 'all');
  const priorityFilter = String(filters.priority || 'all').toLowerCase();
  const statusFilter = String(filters.status || 'all').toLowerCase();
  const areaFilter = String(filters.area || 'all').toLowerCase();

  const cutoffMs =
    dateRange === 'today'
      ? new Date(new Date().toISOString().slice(0, 10)).getTime()
      : dateRange === '7d'
        ? now - 7 * 24 * 60 * 60 * 1000
        : dateRange === '30d'
          ? now - 30 * 24 * 60 * 60 * 1000
          : 0;

  const enrichedAll = (allowedReports || []).map((r) => {
    const pr = getEffectivePriority(r, 1);
    return {
      ...r,
      effectivePriority: pr.effectivePriority,
      aiPriority: pr.aiPriority,
      categoryDisplay: normalizeCategoryLabel(r),
    };
  });

  const filtered = enrichedAll.filter((r) => {
    const t = new Date(r.submittedAt || 0).getTime();
    if (cutoffMs && t < cutoffMs) return false;
    if (categoryFilter !== 'all' && r.categoryDisplay !== categoryFilter && r.category !== categoryFilter) {
      return false;
    }
    if (priorityFilter !== 'all' && r.effectivePriority !== priorityFilter) return false;
    if (statusFilter !== 'all') {
      const st = String(r.status || '').toLowerCase();
      if (statusFilter === 'escalated') {
        if (r.ownershipStatus !== 'escalated' && !r.escalatedToBoth) return false;
      } else if (st !== statusFilter) {
        return false;
      }
    }
    if (areaFilter !== 'all') {
      const areaVal = String(r.district || r.locationLabel || 'Odisha').trim().toLowerCase();
      if (areaVal !== areaFilter) return false;
    }
    return true;
  });

  const totalReports = filtered.length;
  const criticalReports = filtered.filter((r) => r.effectivePriority === 'critical').length;
  const unresolvedReports = filtered.filter((r) => !isResolvedStatus(r.status)).length;
  const resolvedReports = filtered.filter((r) => isResolvedStatus(r.status)).length;

  // Category Breakdown
  const catMap = new Map();
  for (const r of filtered) {
    const key = r.categoryDisplay;
    const item = catMap.get(key) || {
      category: key,
      total: 0,
      pending: 0,
      criticalOrHigh: 0,
    };
    item.total += 1;
    if (!isResolvedStatus(r.status)) item.pending += 1;
    if (r.effectivePriority === 'critical' || r.effectivePriority === 'high') {
      item.criticalOrHigh += 1;
    }
    catMap.set(key, item);
  }
  const categoryBreakdown = [...catMap.values()].sort(
    (a, b) => b.total - a.total || b.criticalOrHigh - a.criticalOrHigh
  );

  // Area Report Overview (only real localities/districts from DB)
  const areaMap = new Map();
  for (const r of filtered) {
    const area = String(r.district || r.locationLabel || 'Odisha').trim() || 'Odisha';
    const cur = areaMap.get(area) || {
      area,
      total: 0,
      pending: 0,
      highestPriority: 'normal',
      catCounts: new Map(),
    };
    cur.total += 1;
    if (!isResolvedStatus(r.status)) cur.pending += 1;
    if ((PRIORITY_RANK[r.effectivePriority] ?? 3) < (PRIORITY_RANK[cur.highestPriority] ?? 3)) {
      cur.highestPriority = r.effectivePriority;
    }
    cur.catCounts.set(r.categoryDisplay, (cur.catCounts.get(r.categoryDisplay) || 0) + 1);
    areaMap.set(area, cur);
  }
  const areaOverview = [...areaMap.values()]
    .map((a) => {
      let topCat = 'Other';
      let maxC = -1;
      for (const [k, v] of a.catCounts.entries()) {
        if (v > maxC) {
          maxC = v;
          topCat = k;
        }
      }
      return {
        area: a.area,
        total: a.total,
        pending: a.pending,
        highestPriority: a.highestPriority,
        topCategory: topCat,
      };
    })
    .sort((a, b) => b.total - a.total || b.pending - a.pending)
    .slice(0, 8);

  // Urgent Attention Required
  const urgentCases = sortReportsByPriority(
    filtered.filter(
      (r) =>
        !isResolvedStatus(r.status) &&
        (r.effectivePriority === 'critical' ||
          r.effectivePriority === 'high' ||
          r.ownershipStatus === 'escalated' ||
          r.escalatedToBoth)
    )
  )
    .slice(0, 8)
    .map((r) => ({
      id: r.id,
      referenceId: r.referenceId || r.id,
      title: r.title,
      category: r.categoryDisplay,
      locationLabel: r.locationLabel || 'Odisha',
      priority: r.effectivePriority,
      status: r.status,
      assigned: Boolean(r.assignment?.assignedStaffId),
      escalated: Boolean(r.ownershipStatus === 'escalated' || r.escalatedToBoth),
      submittedAt: r.submittedAt,
      reason: r.aiPriority?.reason || r.aiPriority?.explanation || '',
    }));

  // Response Progress (using actual existing workflow statuses)
  const progressCounts = {
    submitted: 0,
    under_review: 0,
    verified: 0,
    in_progress: 0,
    waiting_for_info: 0,
    escalated: 0,
    resolved: 0,
    referred: 0,
  };
  for (const r of filtered) {
    const st = String(r.status || '').toLowerCase();
    if (st === 'submitted' || st === 'received' || st === 'forwarded') progressCounts.submitted += 1;
    else if (st === 'under_review' || st === 'field_verification_required') progressCounts.under_review += 1;
    else if (st === 'verified') progressCounts.verified += 1;
    else if (st === 'in_progress' || st === 'action_taken') progressCounts.in_progress += 1;
    else if (st === 'info_required') progressCounts.waiting_for_info += 1;
    else if (st === 'resolved' || st === 'closed') progressCounts.resolved += 1;
    else if (st === 'referred_to_authority') progressCounts.referred += 1;
    if (!isResolvedStatus(st) && (r.ownershipStatus === 'escalated' || r.escalatedToBoth)) {
      progressCounts.escalated += 1;
    }
  }

  // Reports Over Time (grouped by day for 7d/30d, or 4-hour blocks for today)
  const timeSeriesMap = new Map();
  for (const r of filtered) {
    const d = new Date(r.submittedAt || 0);
    if (Number.isNaN(d.getTime())) continue;
    const key =
      dateRange === 'today'
        ? `${String(Math.floor(d.getHours() / 4) * 4).padStart(2, '0')}:00`
        : d.toISOString().slice(0, 10);
    timeSeriesMap.set(key, (timeSeriesMap.get(key) || 0) + 1);
  }
  const timeSeries = [...timeSeriesMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([label, count]) => ({ label, count }));

  // Shelter Situation Overview (strictly from shelter-related citizen complaints)
  const shelterReports = filtered.filter(
    (r) =>
      r.category === 'shelter_complaint' ||
      `${r.title || ''} ${r.description || ''}`.toLowerCase().includes('shelter')
  );
  const shelterOverview = {
    totalShelterReports: shelterReports.length,
    foodComplaints: shelterReports.filter((r) =>
      /\b(food|hungry|meal|ration)\b/i.test(`${r.title} ${r.description}`)
    ).length,
    waterComplaints: shelterReports.filter((r) =>
      /\b(water|drinking)\b/i.test(`${r.title} ${r.description}`)
    ).length,
    sanitationComplaints: shelterReports.filter((r) =>
      /\b(sanitation|toilet|hygiene|dirty|clean)\b/i.test(`${r.title} ${r.description}`)
    ).length,
    medicalComplaints: shelterReports.filter((r) =>
      /\b(medical|medicine|doctor|sick|injury)\b/i.test(`${r.title} ${r.description}`)
    ).length,
    unresolvedShelterComplaints: shelterReports.filter((r) => !isResolvedStatus(r.status)).length,
  };

  // Incident Cluster Overview
  const filteredIds = new Set(filtered.map((r) => r.id));
  const scopedClusters = (hydratedClusters || []).filter((cl) =>
    (cl.reportIds || []).some((id) => filteredIds.has(id))
  );
  const clusterOverview = {
    totalClusters: scopedClusters.length,
    confirmedClusters: scopedClusters.filter((c) => c.status === 'confirmed_incident').length,
    unresolvedClusters: scopedClusters.filter((c) => c.status !== 'resolved').length,
    criticalClusters: scopedClusters.filter((c) => c.highestPriority === 'critical').length,
    topClusters: scopedClusters.slice(0, 5).map((c) => ({
      clusterId: c.clusterId,
      title: c.title,
      locationLabel: c.locationLabel,
      reportCount: c.reportCount,
      pendingCount: c.pendingCount ?? 0,
      highestPriority: c.highestPriority,
      status: c.status,
    })),
  };

  // Current Situation (factual plain-language statements derived only from real counts)
  const currentSituationStatements = [];
  if (totalReports === 0) {
    currentSituationStatements.push('No citizen reports match the current queue and filters.');
  } else {
    const critPending = filtered.filter(
      (r) => r.effectivePriority === 'critical' && !isResolvedStatus(r.status)
    ).length;
    if (critPending > 0) {
      currentSituationStatements.push(
        `${critPending} critical ${critPending === 1 ? 'report is' : 'reports are'} awaiting staff review.`
      );
    }
    if (categoryBreakdown[0]) {
      currentSituationStatements.push(
        `Most reported category: ${categoryBreakdown[0].category} (${categoryBreakdown[0].total} reports).`
      );
    }
    if (areaOverview[0]) {
      currentSituationStatements.push(
        `Highest report volume area: ${areaOverview[0].area} (${areaOverview[0].total} reports).`
      );
    }
    if (unresolvedReports > 0) {
      currentSituationStatements.push(
        `${unresolvedReports} ${unresolvedReports === 1 ? 'report awaits' : 'reports await'} staff action or completion.`
      );
    }
    if (shelterOverview.unresolvedShelterComplaints > 0) {
      currentSituationStatements.push(
        `${shelterOverview.unresolvedShelterComplaints} shelter-related ${
          shelterOverview.unresolvedShelterComplaints === 1 ? 'complaint requires' : 'complaints require'
        } attention.`
      );
    }
    const missingOpen = filtered.filter(
      (r) => r.category === 'missing_person' && !isResolvedStatus(r.status)
    ).length;
    if (missingOpen > 0) {
      currentSituationStatements.push(
        `${missingOpen} missing-person ${missingOpen === 1 ? 'case requires' : 'cases require'} authorized follow-up.`
      );
    }
  }

  return {
    scope: {
      role,
      queueLabel:
        role === 'Operations Officer'
          ? 'Guest Reports Queue (+ shared escalations)'
          : 'Authenticated Citizen Cases Queue (+ shared escalations)',
      dateRange,
      generatedAt: new Date().toISOString(),
    },
    summaryCards: {
      totalReports,
      criticalReports,
      unresolvedReports,
      resolvedReports,
    },
    currentSituationStatements,
    categoryBreakdown,
    areaOverview,
    urgentCases,
    progressCounts,
    timeSeries,
    clusterOverview,
    shelterOverview,
    availableAreas: [...new Set(enrichedAll.map((r) => String(r.district || r.locationLabel || 'Odisha').trim()))].sort(),
    availableCategories: [...new Set(enrichedAll.map((r) => r.categoryDisplay))].sort(),
  };
}

export async function generateAiSituationBrief(snapshot) {
  if (!snapshot || snapshot.summaryCards?.totalReports === 0) {
    return {
      available: true,
      bullets: ['No citizen reports are currently present in the selected scope.'],
      generatedAt: new Date().toISOString(),
      label: 'AI summary of citizen reports',
    };
  }

  const anonymizedPayload = {
    scope: snapshot.scope?.queueLabel,
    summaryCards: snapshot.summaryCards,
    topCategories: (snapshot.categoryBreakdown || []).slice(0, 5),
    topAreas: (snapshot.areaOverview || []).slice(0, 5),
    progressCounts: snapshot.progressCounts,
    clusterOverview: {
      totalClusters: snapshot.clusterOverview?.totalClusters || 0,
      criticalClusters: snapshot.clusterOverview?.criticalClusters || 0,
      unresolvedClusters: snapshot.clusterOverview?.unresolvedClusters || 0,
    },
    shelterOverview: snapshot.shelterOverview,
  };

  const prompt = [
    'You are summarizing citizen-submitted disaster reports for district staff.',
    'Use ONLY the exact numbers and facts in the JSON snapshot below.',
    'Do NOT invent incidents, locations, casualties, weather, or official relief approvals.',
    'Do NOT include any personal citizen names or contacts.',
    'Return JSON: {"bullets":["short plain-language bullet 1", "..."]} with 3 to 5 concise bullets.',
    JSON.stringify(anonymizedPayload),
  ].join('\n');

  // 1. Primary for Staff AI: Groq
  if (isGroqConfigured()) {
    const groqRes = await callGroqChat({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
      maxTokens: 800,
      timeoutMs: 12000,
      jsonMode: true,
    });
    if (groqRes.ok) {
      try {
        const parsed = JSON.parse(groqRes.content);
        const bullets = Array.isArray(parsed?.bullets)
          ? parsed.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 6)
          : [];
        if (bullets.length) {
          return {
            available: true,
            bullets,
            generatedAt: new Date().toISOString(),
            label: 'AI summary of citizen reports',
          };
        }
      } catch {
        // Fall through to Gemini fallback
      }
    }
  }

  // 2. Fallback: Gemini
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { available: false, bullets: [], generatedAt: new Date().toISOString() };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_BRIEF_MODEL)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 320,
            responseMimeType: 'application/json',
          },
        }),
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      return { available: false, bullets: [], generatedAt: new Date().toISOString() };
    }
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(raw);
    const bullets = Array.isArray(parsed?.bullets)
      ? parsed.bullets.map((b) => String(b).trim()).filter(Boolean).slice(0, 6)
      : [];
    if (!bullets.length) {
      return { available: false, bullets: [], generatedAt: new Date().toISOString() };
    }
    return {
      available: true,
      bullets,
      generatedAt: new Date().toISOString(),
      label: 'AI summary of citizen reports',
    };
  } catch {
    return { available: false, bullets: [], generatedAt: new Date().toISOString() };
  } finally {
    clearTimeout(timer);
  }
}
