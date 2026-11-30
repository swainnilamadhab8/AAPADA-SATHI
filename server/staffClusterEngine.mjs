import {
  PRIORITY_RANK,
  getEffectivePriority,
  getReportSubmissionChannel,
  isResolvedStatus,
  sortReportsByPriority,
} from './staffPriorityEngine.mjs';

export const CLUSTER_MAX_GEO_METERS = 1500;
export const CLUSTER_MAX_TIME_HOURS = 72;

export const CLUSTER_STATUSES = [
  'potential_cluster',
  'under_staff_review',
  'confirmed_incident',
  'monitoring',
  'resolved',
];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'near', 'here', 'there',
  'have', 'has', 'are', 'was', 'were', 'been', 'being', 'into', 'onto', 'over',
  'under', 'report', 'reported', 'damage', 'odisha', 'please', 'help', 'need',
  'needs', 'area', 'village', 'district', 'block', 'main', 'very', 'citizen',
]);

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

function getSpecificCategory(r) {
  return String(r.damageCategory || r.category || '').toLowerCase();
}

function areCategoriesCompatible(a, b) {
  const specA = getSpecificCategory(a);
  const specB = getSpecificCategory(b);
  if (specA && specB && specA !== specB) {
    // Allow 'other' or generic 'emergency' only if main category matches AND text strongly overlaps
    if (specA !== 'other' && specB !== 'other') {
      return false;
    }
  }
  return String(a.category || '').toLowerCase() === String(b.category || '').toLowerCase();
}

function normalizeLocality(loc) {
  return String(loc || '').trim().toLowerCase();
}

function isGenericLocation(loc) {
  return !loc || loc === 'odisha' || loc === 'unknown';
}

export function calculateReportSimilarity(a, b) {
  if (!a || !b || a.id === b.id) return { related: false, score: 0, reasons: [] };
  if (getReportSubmissionChannel(a) !== getReportSubmissionChannel(b)) {
    return { related: false, score: 0, reasons: [] };
  }
  if (!areCategoriesCompatible(a, b)) {
    return { related: false, score: 0, reasons: [] };
  }

  const tA = new Date(a.submittedAt || 0).getTime();
  const tB = new Date(b.submittedAt || 0).getTime();
  const hoursApart = Math.abs(tA - tB) / (60 * 60 * 1000);
  if (hoursApart > CLUSTER_MAX_TIME_HOURS) {
    return { related: false, score: 0, reasons: [] };
  }

  const reasons = [];
  let score = 0;

  // Photo hash match (supported existing capability)
  const hashA = a.evidenceVerification?.duplicateInfo?.matchedHash || a.evidence?.[0]?.hash;
  const hashB = b.evidenceVerification?.duplicateInfo?.matchedHash || b.evidence?.[0]?.hash;
  const photoMatch = Boolean(hashA && hashB && hashA === hashB);
  if (photoMatch) {
    score += 0.5;
    reasons.push('Similar uploaded photo');
  }

  // Geographic proximity check
  const hasCoordsA = typeof a.latitude === 'number' && typeof a.longitude === 'number';
  const hasCoordsB = typeof b.latitude === 'number' && typeof b.longitude === 'number';
  let distMeters = null;
  if (hasCoordsA && hasCoordsB) {
    distMeters = haversineMeters(a.latitude, a.longitude, b.latitude, b.longitude);
    if (distMeters > CLUSTER_MAX_GEO_METERS) {
      // Distant locations must NOT be clustered even with similar descriptions
      return { related: false, score: 0, reasons: [] };
    }
    score += 0.35;
    reasons.push(`Within ${Math.round(distMeters)}m`);
  }

  // Locality / district / address check
  const locA = normalizeLocality(a.locationLabel);
  const locB = normalizeLocality(b.locationLabel);
  const sameSpecificLoc =
    !isGenericLocation(locA) &&
    !isGenericLocation(locB) &&
    (locA === locB || locA.includes(locB) || locB.includes(locA));
  if (sameSpecificLoc) {
    score += 0.25;
    reasons.push('Matching locality');
  }

  // Description & title similarity
  const tokensA = tokenize(`${a.title || ''} ${a.description || ''}`);
  const tokensB = tokenize(`${b.title || ''} ${b.description || ''}`);
  const textSim = jaccardSimilarity(tokensA, tokensB);
  if (textSim >= 0.15) {
    score += Math.min(0.4, textSim);
    reasons.push('Similar incident description');
  }

  // Require BOTH location/geo signal AND semantic/photo/category signal
  // Distance alone or village alone must NOT group unrelated incidents
  if (hasCoordsA && hasCoordsB) {
    const related = photoMatch || textSim >= 0.18;
    return { related, score: Number(score.toFixed(2)), reasons };
  }

  // Conservative rule when GPS is missing: require same specific locality AND stronger text similarity
  const related = photoMatch || (sameSpecificLoc && textSim >= 0.25);
  return { related, score: Number(score.toFixed(2)), reasons };
}

function deriveIncidentTitle(members) {
  const primary = members[0];
  const specific = primary.damageCategory || primary.category || 'incident';
  const joined = members.map((m) => `${m.title || ''} ${m.description || ''}`).join(' ').toLowerCase();
  if (/\bbridge\b/.test(joined)) return `Possible Bridge Damage — ${members.length} related reports`;
  if (/\b(flood|waterlog|submerged)\b/.test(joined) && /\broad\b/.test(joined)) {
    return `Possible Flooded Road — ${members.length} related reports`;
  }
  if (/\b(electric|pole|live wire|transformer)\b/.test(joined)) {
    return `Possible Electrical Hazard — ${members.length} related reports`;
  }
  const pretty = String(specific)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return `Possible ${pretty} Incident — ${members.length} related reports`;
}

export function hydrateClusterWithReports(clusterDoc, allReports) {
  const reportById = new Map((allReports || []).map((r) => [r.id, r]));
  const members = (clusterDoc.reportIds || [])
    .map((id) => reportById.get(id))
    .filter(Boolean);

  const enrichedMembers = sortReportsByPriority(
    members.map((r) => {
      const pr = getEffectivePriority(r, members.length);
      return { ...r, ...pr };
    })
  );

  const counts = { critical: 0, high: 0, medium: 0, normal: 0 };
  let pendingCount = 0;
  let verifiedCount = 0;
  let resolvedCount = 0;
  for (const m of enrichedMembers) {
    const lvl = m.effectivePriority || 'normal';
    counts[lvl] = (counts[lvl] || 0) + 1;
    const st = String(m.status || '').toLowerCase();
    if (st === 'resolved') resolvedCount += 1;
    else if (st === 'verified') verifiedCount += 1;
    else pendingCount += 1;
  }

  const highestPriority =
    counts.critical > 0
      ? 'critical'
      : counts.high > 0
        ? 'high'
        : counts.medium > 0
          ? 'medium'
          : 'normal';

  const coords = enrichedMembers.filter(
    (r) => typeof r.latitude === 'number' && typeof r.longitude === 'number'
  );
  const latitude = coords.length
    ? Number((coords.reduce((s, r) => s + r.latitude, 0) / coords.length).toFixed(5))
    : clusterDoc.latitude ?? null;
  const longitude = coords.length
    ? Number((coords.reduce((s, r) => s + r.longitude, 0) / coords.length).toFixed(5))
    : clusterDoc.longitude ?? null;

  const times = enrichedMembers
    .map((r) => new Date(r.submittedAt || 0).getTime())
    .filter((t) => Number.isFinite(t) && t > 0)
    .sort((a, b) => a - b);

  const firstReportedAt = times.length ? new Date(times[0]).toISOString() : clusterDoc.createdAt;
  const latestSubmittedAt = times.length
    ? new Date(times[times.length - 1]).toISOString()
    : clusterDoc.updatedAt;

  const primaryLoc =
    clusterDoc.locationLabel ||
    enrichedMembers.find((r) => !isGenericLocation(normalizeLocality(r.locationLabel)))?.locationLabel ||
    enrichedMembers[0]?.locationLabel ||
    'Odisha';
  const primaryDistrict =
    clusterDoc.district ||
    enrichedMembers.find((r) => r.district)?.district ||
    null;

  const title =
    clusterDoc.manualTitle ||
    (enrichedMembers.length >= 1 ? deriveIncidentTitle(enrichedMembers) : clusterDoc.title);

  return {
    id: clusterDoc.id,
    clusterId: clusterDoc.id,
    title,
    manualTitle: clusterDoc.manualTitle || null,
    category: clusterDoc.category || enrichedMembers[0]?.category || 'damage',
    damageCategory: clusterDoc.damageCategory || enrichedMembers[0]?.damageCategory || null,
    submissionChannel: clusterDoc.submissionChannel || (enrichedMembers[0] ? getReportSubmissionChannel(enrichedMembers[0]) : 'guest'),
    locationLabel: primaryLoc,
    district: primaryDistrict,
    latitude,
    longitude,
    reportCount: enrichedMembers.length,
    criticalCount: counts.critical,
    highCount: counts.high,
    mediumCount: counts.medium,
    normalCount: counts.normal,
    pendingCount,
    verifiedCount,
    resolvedCount,
    firstReportedAt,
    latestSubmittedAt,
    highestPriority,
    priority: highestPriority,
    status: clusterDoc.status || 'potential_cluster',
    summary:
      clusterDoc.summary ||
      `${enrichedMembers.length} citizen reports near ${primaryLoc} describe related ${String(
        clusterDoc.damageCategory || clusterDoc.category || 'incident'
      ).replace(/_/g, ' ')} conditions. Original reports remain separate.`,
    reportIds: enrichedMembers.map((r) => r.id),
    manualReportIds: clusterDoc.manualReportIds || [],
    excludedReportIds: clusterDoc.excludedReportIds || [],
    notes: clusterDoc.notes || [],
    history: clusterDoc.history || [],
    createdAt: clusterDoc.createdAt,
    updatedAt: clusterDoc.updatedAt,
    memberReports: enrichedMembers,
  };
}

export function syncAndPersistClusters(db) {
  if (!db) return [];
  if (!Array.isArray(db.incidentClusters)) {
    db.incidentClusters = [];
  }
  const reports = (db.reports || []).filter((r) => !isResolvedStatus(r.status));
  const now = new Date().toISOString();
  let changed = false;

  // 1. Clean up any deleted report IDs while respecting manual additions and exclusions
  const validIds = new Set((db.reports || []).map((r) => r.id));
  for (const cl of db.incidentClusters) {
    const prevLen = (cl.reportIds || []).length;
    cl.reportIds = (cl.reportIds || []).filter((id) => validIds.has(id));
    if (cl.reportIds.length !== prevLen) changed = true;
  }

  // 2. Try matching each active report into an existing cluster or forming a new cluster
  const assignedToCluster = new Set();
  for (const cl of db.incidentClusters) {
    for (const rid of cl.reportIds || []) {
      assignedToCluster.add(rid);
    }
  }

  for (const report of reports) {
    if (assignedToCluster.has(report.id)) continue;

    // Check against existing clusters first
    let matchedCluster = null;
    for (const cl of db.incidentClusters) {
      if ((cl.excludedReportIds || []).includes(report.id)) continue;
      if (cl.status === 'resolved') continue;
      const members = (cl.reportIds || [])
        .map((id) => reports.find((r) => r.id === id))
        .filter(Boolean);
      const match = members.some((m) => calculateReportSimilarity(report, m).related);
      if (match) {
        matchedCluster = cl;
        break;
      }
    }

    if (matchedCluster) {
      matchedCluster.reportIds.push(report.id);
      matchedCluster.updatedAt = now;
      matchedCluster.history = [
        ...(matchedCluster.history || []),
        {
          actor: 'system',
          action: 'report_auto_associated',
          note: `Added related report ${report.referenceId || report.id}.`,
          timestamp: now,
        },
      ];
      assignedToCluster.add(report.id);
      changed = true;
      continue;
    }

    // Otherwise compare against unclustered active reports to form a new cluster
    const peers = [];
    for (const other of reports) {
      if (other.id === report.id || assignedToCluster.has(other.id)) continue;
      if (calculateReportSimilarity(report, other).related) {
        peers.push(other);
      }
    }

    if (peers.length >= 1) {
      const group = [report, ...peers];
      const clusterId = `cl-${report.id}`;
      // Avoid creating duplicate clusters for the same seed
      if (!db.incidentClusters.some((c) => c.id === clusterId)) {
        const primaryLoc =
          group.find((r) => !isGenericLocation(normalizeLocality(r.locationLabel)))?.locationLabel ||
          group[0].locationLabel ||
          'Odisha';
        const primaryDistrict = group.find((r) => r.district)?.district || null;
        const newCluster = {
          id: clusterId,
          title: deriveIncidentTitle(group),
          manualTitle: null,
          category: group[0].category,
          damageCategory: group[0].damageCategory || null,
          submissionChannel: getReportSubmissionChannel(group[0]),
          locationLabel: primaryLoc,
          district: primaryDistrict,
          status: 'potential_cluster',
          reportIds: group.map((r) => r.id),
          manualReportIds: [],
          excludedReportIds: [],
          notes: [],
          history: [
            {
              actor: 'system',
              action: 'cluster_created',
              note: `Grouped ${group.length} potentially related reports near ${primaryLoc}.`,
              timestamp: now,
            },
          ],
          createdAt: now,
          updatedAt: now,
        };
        db.incidentClusters.unshift(newCluster);
        for (const m of group) assignedToCluster.add(m.id);
        changed = true;
      }
    }
  }

  return { clusters: db.incidentClusters, changed };
}

export function sortHydratedClusters(clusters) {
  return [...clusters].sort((a, b) => {
    const aRank = PRIORITY_RANK[a.highestPriority || 'normal'] ?? 3;
    const bRank = PRIORITY_RANK[b.highestPriority || 'normal'] ?? 3;
    if (aRank !== bRank) return aRank - bRank;

    const aPending = a.pendingCount > 0 ? 0 : 1;
    const bPending = b.pendingCount > 0 ? 0 : 1;
    if (aPending !== bPending) return aPending - bPending;

    return new Date(b.latestSubmittedAt || 0).getTime() - new Date(a.latestSubmittedAt || 0).getTime();
  });
}

export function computeHotspotAnalysis(reports, hydratedClusters) {
  const nowMs = Date.now();
  const last24hMs = 24 * 60 * 60 * 1000;
  const areaMap = new Map();
  const categoryMap = new Map();

  for (const r of reports || []) {
    const areaKey = String(r.district || r.locationLabel || 'Odisha').trim() || 'Odisha';
    const existingArea = areaMap.get(areaKey) || {
      area: areaKey,
      totalReports: 0,
      unresolvedCount: 0,
      recent24hCount: 0,
      criticalOrHighCount: 0,
    };
    existingArea.totalReports += 1;
    if (!isResolvedStatus(r.status)) existingArea.unresolvedCount += 1;
    if (nowMs - new Date(r.submittedAt || 0).getTime() <= last24hMs) {
      existingArea.recent24hCount += 1;
    }
    const pr = r.effectivePriority || getEffectivePriority(r).effectivePriority;
    if (pr === 'critical' || pr === 'high') {
      existingArea.criticalOrHighCount += 1;
    }
    areaMap.set(areaKey, existingArea);

    const catKey = String(r.damageCategory || r.category || 'other').replace(/_/g, ' ');
    categoryMap.set(catKey, (categoryMap.get(catKey) || 0) + 1);
  }

  const areas = [...areaMap.values()]
    .sort((a, b) => b.totalReports - a.totalReports || b.unresolvedCount - a.unresolvedCount)
    .slice(0, 6);

  const topCategories = [...categoryMap.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const increasingClusters = (hydratedClusters || [])
    .filter((c) => c.status !== 'resolved' && c.reportCount >= 2)
    .slice(0, 4)
    .map((c) => ({
      clusterId: c.id,
      title: c.title,
      locationLabel: c.locationLabel,
      reportCount: c.reportCount,
      pendingCount: c.pendingCount,
      highestPriority: c.highestPriority,
    }));

  return {
    areas,
    topCategories,
    increasingClusters,
    totalReportsAnalyzed: (reports || []).length,
    unresolvedTotal: (reports || []).filter((r) => !isResolvedStatus(r.status)).length,
  };
}
