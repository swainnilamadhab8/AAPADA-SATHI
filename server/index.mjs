import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './env.mjs';
import { assessAiImageAuthenticity } from './aiAuthenticityDetector.mjs';
import {
  GEMINI_CHAT_MODEL,
  GeminiChatError,
  generateAiSahayataReply,
  isEmergencyPhotoAccepted,
  resolveDepartment,
  synthesizeVoiceSpeech,
  transcribeAndNormalizeVoice,
  verifyPhotoWithAi,
} from './aiEngine.mjs';
import { transcribeWithDedicatedAsr } from './odiaAsrService.mjs';
import { PROTOTYPE_ODISHA_LOCATIONS } from './locationsData.mjs';
import { parseMultipart } from './multipart.mjs';
import {
  computeSituationOverview,
  generateAiSituationBrief,
} from './staffAnalyticsEngine.mjs';
import {
  CLUSTER_STATUSES,
  computeHotspotAnalysis,
  hydrateClusterWithReports,
  sortHydratedClusters,
  syncAndPersistClusters,
} from './staffClusterEngine.mjs';
import {
  PRIORITY_LEVELS,
  applyAiPriorityToReport,
  assessReportPriorityWithGemini,
  classifyIncomingReport,
  computeIncidentClusters,
  computeRulePriority,
  ensureReportsHavePriority,
  getEffectivePriority,
  getReportSubmissionChannel,
  isResolvedStatus,
  sortReportsByPriority,
} from './staffPriorityEngine.mjs';
import {
  analyzeReportWithAiAssistant,
  isLegacyMisclassifiedPersonalReport,
  sanitizeSuggestedCategoryForChannel,
} from './staffAiAssistant.mjs';
import { hashPassword, loadDb, saveDb, verifyPassword } from './store.mjs';

const mockAadhaarOtpStore = new Map();
const registerOtpStore = new Map();
const loginOtpStore = new Map();
const forgotOtpStore = new Map();
const rateLimitStore = new Map();
const revokedSessionTokens = new Set();

function checkRateLimit(key, maxCount, windowMs) {
  const now = Date.now();
  const list = (rateLimitStore.get(key) || []).filter((ts) => now - ts < windowMs);
  if (list.length >= maxCount) return false;
  list.push(now);
  rateLimitStore.set(key, list);
  return true;
}

const PORT = Number(process.env.PORT || 4000);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EMERGENCY_UPLOADS_DIR = path.join(__dirname, 'data', 'uploads', 'emergency');
const DAMAGE_UPLOADS_DIR = path.join(__dirname, 'data', 'uploads', 'damage');
const MISSING_UPLOADS_DIR = path.join(__dirname, 'data', 'uploads', 'missing-persons');

function detectSafeImageExt(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png';
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  return null;
}
const SESSION_COOKIE = 'odc_session';
const STAFF_SESSION_COOKIE = 'odc_staff_session';
const SESSION_SECRET = (() => {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  if (process.env.NODE_ENV === 'production') {
    console.warn('[SECURITY] SESSION_SECRET not set in production; using ephemeral runtime secret.');
    return crypto.randomBytes(32).toString('hex');
  }
  return 'odc-local-dev-secret-2026';
})();

function isHttpsRequest(req) {
  return (
    req?.headers?.['x-forwarded-proto'] === 'https' ||
    Boolean(req?.socket?.encrypted) ||
    process.env.NODE_ENV === 'production'
  );
}

function buildSessionCookie(req, name, value, maxAgeSec) {
  const parts = [`${name}=${encodeURIComponent(value)}`, 'HttpOnly', 'Path=/', 'SameSite=Lax'];
  if (typeof maxAgeSec === 'number') parts.push(`Max-Age=${maxAgeSec}`);
  if (isHttpsRequest(req)) parts.push('Secure');
  return parts.join('; ');
}

const STAFF_ACCOUNTS = [
  {
    id: 'staff-ops-01',
    staffId: 'OPS001',
    passwordHash: hashPassword(process.env.STAFF_OPS_PASSCODE || 'Ops@123'),
    name: 'Guest Report Officer',
    role: 'Operations Officer',
    department: 'Guest Response & Field Triage Desk',
    badgeId: 'OPS001',
  },
  {
    id: 'staff-admin-01',
    staffId: 'ADMIN001',
    passwordHash: hashPassword(process.env.STAFF_ADMIN_PASSCODE || 'Admin@123'),
    name: 'Citizen Personal Case Officer',
    role: 'Administrator',
    department: 'Authenticated Citizen Cases & Relief Desk',
    badgeId: 'ADMIN001',
  },
];

function isReportAllowedForStaffRole(report, role) {
  if (!report) return false;
  if (report.category === 'relief') return false;
  const channel = getReportSubmissionChannel(report);
  if (report.assignedQueueRole) {
    return report.assignedQueueRole === role;
  }
  if (role === 'Operations Officer') {
    return channel === 'guest';
  }
  if (role === 'Administrator') {
    return channel === 'personal';
  }
  return false;
}

function deriveOwnershipStatus(r) {
  const st = String(r.status || '').toLowerCase();
  if (st === 'closed') return 'closed';
  if (st === 'resolved') return 'resolved';
  if (st === 'referred_to_authority') return 'referred';
  if (r.ownershipStatus === 'escalated' || r.escalation) return 'escalated';
  if (st === 'info_required') return 'waiting_for_info';
  if (st === 'in_progress' || st === 'action_taken') return 'in_progress';
  if (r.ownershipStatus) return r.ownershipStatus;
  if (r.assignment?.assignedStaffId) return 'assigned';
  return 'unassigned';
}

function deriveNextRequiredAction(r, ownershipStatus) {
  if (ownershipStatus === 'resolved') return 'Resolved — no further action';
  if (ownershipStatus === 'referred') return 'Referred to another authority';
  if (ownershipStatus === 'closed') return 'Closed';
  if (ownershipStatus === 'waiting_for_info') return 'Await citizen follow-up';
  if (ownershipStatus === 'escalated') return 'Urgent supervisor/desk review';
  if (ownershipStatus === 'in_progress') return 'Complete field response & resolve';
  if (ownershipStatus === 'assigned') return 'Start working or verify';
  return 'Assign or accept case';
}

function hasGuestContact(r) {
  return Boolean(
    r.contact ||
      r.phone ||
      r.reporterContact ||
      r.missingPersonDetails?.reporterContact
  );
}

function recordNotification(db, entry) {
  if (!Array.isArray(db.notifications)) db.notifications = [];
  db.notifications.unshift({
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    ...entry,
  });
  if (db.notifications.length > 200) {
    db.notifications = db.notifications.slice(0, 200);
  }
}

function recordCitizenStatusNotification(db, report, staffUser, eventKind, note) {
  if (!report) return;
  const ref = report.referenceId || report.id;
  const statusUpper = String(report.status || 'updated').toUpperCase();
  const actor = staffUser?.name || 'Review Officer';
  let titleEn = `Report Status Updated (${ref})`;
  let titleOr = `ରିପୋର୍ଟ ସ୍ଥିତି ଅପଡେଟ୍ (${ref})`;
  let messageEn = `Your report status is now ${statusUpper} (updated by ${actor}).`;
  let messageOr = `ଆପଣଙ୍କ ରିପୋର୍ଟ ସ୍ଥିତି ବର୍ତ୍ତମାନ ${statusUpper} ଅଟେ (${actor})।`;

  if (eventKind === 'review_started') {
    titleEn = `Review Started (${ref})`;
    titleOr = `ରିପୋର୍ଟ ଯାଞ୍ଚ ଆରମ୍ଭ ହୋଇଛି (${ref})`;
    messageEn = `An officer (${actor}) has started reviewing your report.`;
    messageOr = `ଜଣେ ଅଧିକାରୀ (${actor}) ଆପଣଙ୍କ ରିପୋର୍ଟ ଯାଞ୍ଚ ଆରମ୍ଭ କରିଛନ୍ତି।`;
  } else if (eventKind === 'info_required') {
    titleEn = `Additional Information Required (${ref})`;
    titleOr = `ଅତିରିକ୍ତ ସୂଚନା ଆବଶ୍ୟକ (${ref})`;
    messageEn = note
      ? `Officer requested additional information: ${note}`
      : `An officer requested additional information to continue reviewing your report.`;
    messageOr = note
      ? `ଅଧିକାରୀ ଅତିରିକ୍ତ ସୂଚନା ମାଗିଛନ୍ତି: ${note}`
      : `ଆପଣଙ୍କ ରିପୋର୍ଟ ଯାଞ୍ଚ ଆଗକୁ ବଢ଼ାଇବା ପାଇଁ ଅତିରିକ୍ତ ସୂଚନା ଆବଶ୍ୟକ।`;
  } else if (eventKind === 'resolved') {
    titleEn = `Report Resolved (${ref})`;
    titleOr = `ରିପୋର୍ଟ ସମାଧାନ ହୋଇଛି (${ref})`;
    messageEn = note
      ? `Final update from ${actor}: ${note}`
      : `Your report has been marked resolved by ${actor}.`;
    messageOr = note
      ? `${actor} ଙ୍କ ଚୂଡ଼ାନ୍ତ ଅପଡେଟ୍: ${note}`
      : `ଆପଣଙ୍କ ରିପୋର୍ଟ ${actor} ଙ୍କ ଦ୍ୱାରା ସମାଧାନ ହୋଇଛି।`;
  } else if (eventKind === 'closed') {
    titleEn = `Report Closed (${ref})`;
    titleOr = `ରିପୋର୍ଟ ବନ୍ଦ ହୋଇଛି (${ref})`;
    messageEn = note ? `Case closed by ${actor}: ${note}` : `Your report has been closed by ${actor}.`;
    messageOr = note ? `${actor} ଙ୍କ ଦ୍ୱାରା ବନ୍ଦ ହୋଇଛି: ${note}` : `ଆପଣଙ୍କ ରିପୋର୍ଟ ${actor} ଙ୍କ ଦ୍ୱାରା ବନ୍ଦ ହୋଇଛି।`;
  } else if (eventKind === 'referred') {
    titleEn = `Forwarded for Further Action (${ref})`;
    titleOr = `ପରବର୍ତ୍ତୀ କାର୍ଯ୍ୟାନୁଷ୍ଠାନ ପାଇଁ ପଠାଯାଇଛି (${ref})`;
    messageEn = note
      ? `Forwarded for further action by ${actor}: ${note}`
      : `Your report has been forwarded to the relevant authority for further action.`;
    messageOr = note
      ? `ପରବର୍ତ୍ତୀ କାର୍ଯ୍ୟାନୁଷ୍ଠାନ ପାଇଁ ପଠାଯାଇଛି: ${note}`
      : `ଆପଣଙ୍କ ରିପୋର୍ଟ ପରବର୍ତ୍ତୀ କାର୍ଯ୍ୟାନୁଷ୍ଠାନ ପାଇଁ ସମ୍ପୃକ୍ତ କର୍ତ୍ତୃପକ୍ଷଙ୍କୁ ପଠାଯାଇଛି।`;
  }

  recordNotification(db, {
    kind: eventKind || 'status_update',
    channel: getReportSubmissionChannel(report),
    ownerId: report.ownerId || 'guest',
    reportId: report.id,
    referenceId: report.referenceId,
    status: report.status,
    area: report.locationLabel || 'Odisha',
    titleEn,
    titleOr,
    messageEn,
    messageOr,
    approvedBy: actor,
    deliveryStatus: 'in_app_recorded',
  });
}

function resolveEmergencyType(report) {
  const raw = String(report?.emergencyType || '').trim().toLowerCase();
  const aliasMap = {
    trapped_rescue: 'trapped_rescue',
    road_blocked: 'road_blocked',
    tree: 'road_blocked',
    road: 'road_blocked',
    electric_hazard: 'electric_hazard',
    electric_pole: 'electric_hazard',
    fire_hazard: 'fire_hazard',
    medical_emergency: 'medical_emergency',
    flood_water: 'flood_water',
    flooding: 'flood_water',
    lightning_storm: 'lightning_storm',
    lightning: 'lightning_storm',
    other_urgent: 'other_urgent',
  };
  if (raw && aliasMap[raw]) return aliasMap[raw];
  if (raw) return raw;
  const cat = String(report?.category || '').trim().toLowerCase();
  if (cat !== 'emergency') return null;
  const title = String(report?.title || '').toLowerCase();
  if (title.includes('trapped')) return 'trapped_rescue';
  if (title.includes('electric')) return 'electric_hazard';
  if (title.includes('flood')) return 'flood_water';
  if (title.includes('fire')) return 'fire_hazard';
  if (title.includes('medical')) return 'medical_emergency';
  if (title.includes('road') || title.includes('tree')) return 'road_blocked';
  if (title.includes('lightning') || title.includes('storm')) return 'lightning_storm';
  return 'other_urgent';
}

function syncVerifiedHazardToRecoveryReports(db, report) {
  if (!report || getReportSubmissionChannel(report) !== 'guest') {
    return;
  }
  if (typeof report.latitude !== 'number' || typeof report.longitude !== 'number') {
    return;
  }
  const status = String(report.status || '').toLowerCase();
  if (!['verified', 'in_progress', 'resolved'].includes(status)) {
    return;
  }
  db.recoveryReports = db.recoveryReports || [];
  const emgType = resolveEmergencyType(report) || 'other_urgent';
  const catMap = {
    road_blocked: 'road',
    electric_hazard: 'electric_pole',
    flood_water: 'flooding',
    trapped_rescue: 'other',
    fire_hazard: 'other',
    medical_emergency: 'other',
    lightning_storm: 'other',
    other_urgent: 'other',
  };
  const recoveryStatus = status === 'in_progress' ? 'under_review' : status;
  const verificationTier =
    status === 'resolved' ? 'resolved_confirmed' : status === 'verified' ? 'platform_verified' : 'under_verification';
  const recId = `staff-hazard-${report.id}`;
  const entry = {
    id: recId,
    referenceId: report.referenceId,
    category: catMap[emgType] || 'other',
    title: report.title,
    shortDescription: report.description || 'Verified hazard update from Staff Operations.',
    locality: report.locationLabel || 'Odisha',
    latitude: report.latitude,
    longitude: report.longitude,
    submittedAt: report.submittedAt,
    updatedAt: report.updatedAt || new Date().toISOString(),
    status: recoveryStatus,
    verificationTier,
    assignedDepartment: report.assignedDepartment || 'District Emergency Operations Centre (DEOC)',
    publicEvidenceAllowed: false,
    timeline: (report.timeline || []).slice(-5).map((t) => ({
      status: t.status === 'in_progress' ? 'under_review' : t.status,
      timestamp: t.timestamp,
      note: t.explanation,
    })),
  };
  const idx = db.recoveryReports.findIndex(
    (item) => item.id === recId || item.referenceId === report.referenceId
  );
  if (idx >= 0) {
    db.recoveryReports[idx] = { ...db.recoveryReports[idx], ...entry };
  } else {
    db.recoveryReports.unshift(entry);
  }
}

function buildStaffReportSummary(r, clusterMap) {
  const cluster = clusterMap.get(r.id) || null;
  const priorityInfo = getEffectivePriority(r, cluster ? cluster.reportCount : 1);
  const photoCount = Array.isArray(r.evidence) ? r.evidence.length : 0;
  const aiRelevant = r.evidenceVerification?.aiAnalysis?.relevant;
  const photoVerifiedStatus =
    photoCount === 0
      ? 'No Photo'
      : aiRelevant === true
        ? 'Verified'
        : 'Needs Review';
  const ownershipStatus = deriveOwnershipStatus(r);

  return {
    id: r.id,
    referenceId: r.referenceId,
    ownerId: r.ownerId || 'guest',
    isDemoData: Boolean(r.isDemoData),
    submissionChannel: getReportSubmissionChannel(r),
    assignedQueueRole: r.assignedQueueRole || null,
    reportClassification: r.reportClassification || classifyIncomingReport(r),
    handedOverFrom: r.handedOverFrom || null,
    escalatedToBoth: Boolean(r.escalatedToBoth),
    ownershipStatus,
    assignment: r.assignment || null,
    escalation: r.escalation || null,
    resolution: r.resolution || null,
    referral: r.referral || null,
    nextRequiredAction: deriveNextRequiredAction(r, ownershipStatus),
    guestContactAvailable: hasGuestContact(r),
    category: r.category,
    emergencyType: resolveEmergencyType(r),
    damageCategory: r.damageCategory,
    title: r.title,
    description: r.description,
    status: r.status,
    severity: r.severity || null,
    locationLabel: r.locationLabel || 'Odisha',
    district: r.district || r.personalLossDetails?.district || null,
    block: r.block || r.personalLossDetails?.block || null,
    gramPanchayat: r.gramPanchayat || r.personalLossDetails?.gramPanchayat || null,
    village: r.village || r.personalLossDetails?.village || null,
    locality: r.locality || null,
    latitude: typeof r.latitude === 'number' ? r.latitude : null,
    longitude: typeof r.longitude === 'number' ? r.longitude : null,
    assignedDepartment: r.assignedDepartment,
    departmentCode: r.departmentCode,
    submittedAt: r.submittedAt,
    lastUpdatedAt:
      r.evidenceVerification?.staffDecision?.timestamp ||
      r.evidenceVerification?.workflowUpdate?.timestamp ||
      r.updatedAt ||
      r.submittedAt,
    photoCount,
    photoVerifiedStatus,
    assessmentResult: r.evidenceVerification?.assessment?.result || null,
    gpsStatus: r.evidenceVerification?.locationComparison?.status || null,
    possibleDuplicate: Boolean(r.evidenceVerification?.duplicateInfo?.isDuplicate || cluster),
    aiSignalAvailable: Boolean(
      r.evidenceVerification?.aiAnalysis?.available ||
        (r.evidenceVerification?.aiAuthenticity &&
          r.evidenceVerification.aiAuthenticity.status !== 'unavailable')
    ),
    aiPriority: priorityInfo.aiPriority,
    effectivePriority: priorityInfo.effectivePriority,
    staffPriorityOverride: priorityInfo.staffPriorityOverride,
    aiAssistant: r.aiAssistant
      ? {
          ...r.aiAssistant,
          suggestedCategory: sanitizeSuggestedCategoryForChannel(
            r.aiAssistant.suggestedCategory,
            getReportSubmissionChannel(r),
            r
          ),
        }
      : null,
    legacyMisclassified: isLegacyMisclassifiedPersonalReport(r),
    personalLossDetails:
      getReportSubmissionChannel(r) === 'personal' ? r.personalLossDetails || null : null,
    clusterId: cluster ? cluster.clusterId : null,
    clusterSize: cluster ? cluster.reportCount : 1,
    clusterTitle: cluster ? cluster.title : null,
    staffDecision: r.evidenceVerification?.staffDecision || null,
    workflowUpdate: r.evidenceVerification?.workflowUpdate || null,
    damageAssessment: r.evidenceVerification?.damageAssessment || null,
    missingPersonMasked:
      r.missingPersonDetails?.fullName || r.fullName
        ? maskNameForStaff(r.missingPersonDetails?.fullName || r.fullName)
        : null,
  };
}

function maskNameForStaff(name) {
  const clean = String(name || '').trim();
  if (!clean) return 'Masked';
  return clean
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => (p.length <= 1 ? `${p}*` : `${p[0]}${'*'.repeat(Math.min(3, p.length - 1))}`))
    .join(' ');
}

function sanitizeReportForStaffRole(report, role) {
  if (!report) return null;
  if (role === 'Operations Officer' && report.missingPersonDetails) {
    return {
      ...report,
      missingPersonDetails: {
        ...report.missingPersonDetails,
        reporterName: maskNameForStaff(report.missingPersonDetails.reporterName),
        reporterContact: 'Restricted to Supervisor role',
      },
    };
  }
  return report;
}

const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);

function isAllowedOrigin(origin) {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const extraOrigins = String(process.env.CORS_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (extraOrigins.includes(origin)) return true;
    const url = new URL(origin);
    const isLoopbackHost = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    const port = Number(url.port);
    return url.protocol === 'http:' && isLoopbackHost && port >= 5173 && port <= 5199;
  } catch {
    return false;
  }
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Accept');
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  setCorsHeaders(req, res);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function readBodyBuffer(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > 20 * 1024 * 1024) {
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readJsonBody(req) {
  const buf = await readBodyBuffer(req);
  if (!buf.length) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    const err = new Error('Invalid JSON request body');
    err.statusCode = 400;
    throw err;
  }
}

function signSession(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySession(token) {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function getNamedCookie(req, cookieName) {
  const cookieHeader = req.headers.cookie || '';
  const cookies = Object.fromEntries(
    cookieHeader
      .split(';')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const idx = part.indexOf('=');
        return idx === -1 ? [part, ''] : [part.slice(0, idx), decodeURIComponent(part.slice(idx + 1))];
      })
  );
  return cookies[cookieName] || null;
}

function getSessionToken(req) {
  return getNamedCookie(req, SESSION_COOKIE);
}

const VOLUNTEER_SESSION_COOKIE = 'odc_volunteer_session';
const VOLUNTEER_PROOFS_DIR = path.join(__dirname, 'uploads', 'volunteer-proofs');

function getSessionUser(req, db) {
  const token = getSessionToken(req);
  if (!token || revokedSessionTokens.has(token)) return null;
  const payload = verifySession(token);
  if (!payload || payload.portal === 'staff' || payload.portal === 'volunteer') return null;
  if (payload.exp && Date.now() > payload.exp) return null;
  const user = db.users.find((u) => u.id === payload.id);
  if (!user) return null;
  if ((user.sessionVersion || 1) !== (payload.sv || 1)) return null;
  return payload;
}

function getVolunteerSessionUser(req, db) {
  const token = getNamedCookie(req, VOLUNTEER_SESSION_COOKIE);
  if (!token || revokedSessionTokens.has(token)) return null;
  const payload = verifySession(token);
  if (!payload || payload.portal !== 'volunteer') return null;
  if (payload.exp && Date.now() > payload.exp) return null;
  const volunteer = (db.volunteers || []).find((v) => v.id === payload.id);
  if (!volunteer) return null;
  return {
    id: volunteer.id,
    fullName: volunteer.fullName,
    mobile: volunteer.mobile,
    email: volunteer.email || '',
    district: volunteer.district,
    block: volunteer.block,
    area: volunteer.area,
    skills: volunteer.skills || [],
    availability: volunteer.availability,
    emergencyContact: volunteer.emergencyContact || '',
    createdAt: volunteer.createdAt,
  };
}

function getStaffSessionToken(req) {
  return getNamedCookie(req, STAFF_SESSION_COOKIE);
}

function getStaffSessionUser(req) {
  const token = getStaffSessionToken(req);
  if (!token || revokedSessionTokens.has(token)) return null;
  const payload = verifySession(token);
  if (!payload || payload.portal !== 'staff') return null;
  if (payload.exp && Date.now() > payload.exp) return null;
  const staff = STAFF_ACCOUNTS.find((s) => s.id === payload.id);
  if (!staff) return null;
  return {
    id: staff.id,
    staffId: staff.staffId,
    name: staff.name,
    role: staff.role,
    department: staff.department,
    badgeId: staff.badgeId,
  };
}

function makeUniqueId(prefix = 'rep') {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function makeRef(prefix, existingReports = []) {
  const existing = new Set((existingReports || []).map((r) => r.referenceId));
  for (let i = 0; i < 10; i++) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    const ref = `ODC-${prefix}-${new Date().getFullYear()}-${rand}`;
    if (!existing.has(ref)) return ref;
  }
  return `ODC-${prefix}-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    setCorsHeaders(req, res);
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  const db = loadDb();
  const priorityBackfilled = ensureReportsHavePriority(db);
  const { changed: clustersSynced } = syncAndPersistClusters(db);
  if (priorityBackfilled || clustersSynced) {
    saveDb(db);
  }
  const sessionUser = getSessionUser(req, db);
  const staffSessionUser = getStaffSessionUser(req);
  const volunteerSessionUser = getVolunteerSessionUser(req, db);

  try {
    // Health check
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(req, res, 200, {
        ok: true,
        aiMode: process.env.GEMINI_API_KEY?.trim() ? GEMINI_CHAT_MODEL : 'not-configured',
        aiChatConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        aiVisionConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        aiImageDetectorConfigured: Boolean(
          process.env.GEMINI_API_KEY?.trim() || process.env.LOCAL_AI_DETECTOR_URL?.trim()
        ),
        time: new Date().toISOString(),
      });
    }

    // Registration Step 1 & 2: Mock Aadhaar OTP Request & Verification
    if (req.method === 'POST' && pathname === '/api/citizen/auth/register/request-otp') {
      const body = await readJsonBody(req);
      const aadhaarRef = String(body.aadhaarRef || '').trim();
      const last4 = String(body.last4 || '').trim();
      if (!/^[a-f0-9]{64}$/i.test(aadhaarRef) || !/^\d{4}$/.test(last4)) {
        return sendJson(req, res, 400, { error: 'invalid_aadhaar_ref' });
      }
      if (!checkRateLimit(`regotp:${aadhaarRef}`, 5, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'rate_limited' });
      }
      if (db.users.some((u) => u.aadhaarRef === aadhaarRef)) {
        return sendJson(req, res, 409, { error: 'duplicate_aadhaar' });
      }
      const testOtp = '123456';
      const otpHash = crypto.createHmac('sha256', SESSION_SECRET).update(testOtp).digest('hex');
      registerOtpStore.set(aadhaarRef, {
        last4,
        otpHash,
        verified: false,
        attempts: 0,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });
      return sendJson(req, res, 200, {
        ok: true,
        mode: 'MOCK_PROTOTYPE',
        maskedAadhaar: `XXXX-XXXX-${last4}`,
        testOtpHint: testOtp,
      });
    }

    if (req.method === 'POST' && pathname === '/api/citizen/auth/register/verify-otp') {
      const body = await readJsonBody(req);
      const aadhaarRef = String(body.aadhaarRef || '').trim();
      const otp = String(body.otp || '').trim();
      const record = registerOtpStore.get(aadhaarRef);
      if (!record || Date.now() > record.expiresAt) {
        return sendJson(req, res, 400, { error: 'otp_expired' });
      }
      if (record.attempts >= 5) {
        registerOtpStore.delete(aadhaarRef);
        return sendJson(req, res, 429, { error: 'rate_limited' });
      }
      const inputHash = crypto.createHmac('sha256', SESSION_SECRET).update(otp).digest('hex');
      if (!/^\d{6}$/.test(otp) || inputHash !== record.otpHash) {
        record.attempts += 1;
        return sendJson(req, res, 400, { error: 'invalid_otp' });
      }
      record.verified = true;
      return sendJson(req, res, 200, { ok: true, maskedAadhaar: `XXXX-XXXX-${record.last4}` });
    }

    // Citizen Registration (Step 4: Create Account)
    if (req.method === 'POST' && pathname === '/api/citizen/auth/register') {
      const body = await readJsonBody(req);
      const fullName = String(body.fullName || '').trim();
      const aadhaarRef = String(body.aadhaarRef || '').trim();
      const last4 = String(body.last4 || '').trim();
      const phone = String(body.phone || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const confirmPassword = String(body.confirmPassword || '');
      const district = String(body.district || '').trim();
      const block = String(body.block || '').trim();
      const gramPanchayat = String(body.gramPanchayat || '').trim();
      const village = String(body.village || '').trim();
      const acceptedTerms = Boolean(body.acceptedTerms);

      const otpRecord = registerOtpStore.get(aadhaarRef);
      if (!otpRecord || !otpRecord.verified || Date.now() > otpRecord.expiresAt) {
        return sendJson(req, res, 403, { error: 'aadhaar_verification_required' });
      }
      if (!fullName || !/^\d{10}$/.test(phone) || !/^\d{4}$/.test(last4)) {
        return sendJson(req, res, 400, { error: 'invalid_details' });
      }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return sendJson(req, res, 400, { error: 'invalid_email' });
      }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        return sendJson(req, res, 400, { error: 'weak_password' });
      }
      if (password !== confirmPassword) {
        return sendJson(req, res, 400, { error: 'password_mismatch' });
      }
      if (!acceptedTerms) {
        return sendJson(req, res, 400, { error: 'terms_required' });
      }
      if (db.users.some((u) => u.aadhaarRef === aadhaarRef)) {
        return sendJson(req, res, 409, { error: 'duplicate_aadhaar' });
      }
      if (db.users.some((u) => u.phone === phone)) {
        return sendJson(req, res, 409, { error: 'duplicate_phone' });
      }
      if (email && db.users.some((u) => (u.email || '').toLowerCase() === email)) {
        return sendJson(req, res, 409, { error: 'duplicate_email' });
      }

      const newUser = {
        id: `citizen-${crypto.randomUUID().slice(0, 8)}`,
        phone,
        email,
        aadhaarRef,
        aadhaarLast4: last4,
        aadhaarVerified: true,
        aadhaarVerificationMode: 'MOCK_PROTOTYPE',
        aadhaarVerifiedAt: new Date().toISOString(),
        passwordHash: hashPassword(password),
        sessionVersion: 1,
        name: fullName,
        district,
        block,
        gramPanchayat,
        village,
        preferredLanguage: body.preferredLanguage === 'or' ? 'or' : 'en',
        verified: true,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      db.users.push(newUser);
      saveDb(db);
      registerOtpStore.delete(aadhaarRef);
      return sendJson(req, res, 201, {
        ok: true,
        user: { id: newUser.id, name: newUser.name },
      });
    }

    // Citizen Login Method A: Aadhaar + Mock OTP
    if (req.method === 'POST' && pathname === '/api/citizen/auth/login-otp/request') {
      const body = await readJsonBody(req);
      const aadhaarRef = String(body.aadhaarRef || '').trim();
      const last4 = String(body.last4 || '').trim();
      if (!/^[a-f0-9]{64}$/i.test(aadhaarRef) || !/^\d{4}$/.test(last4)) {
        return sendJson(req, res, 400, { error: 'invalid_aadhaar' });
      }
      if (!checkRateLimit(`loginotp:${aadhaarRef}`, 5, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'rate_limited' });
      }
      const user = db.users.find((u) => u.aadhaarRef === aadhaarRef);
      if (!user) {
        return sendJson(req, res, 404, { error: 'account_not_found' });
      }
      const testOtp = '123456';
      const otpHash = crypto.createHmac('sha256', SESSION_SECRET).update(testOtp).digest('hex');
      loginOtpStore.set(aadhaarRef, {
        userId: user.id,
        otpHash,
        attempts: 0,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      return sendJson(req, res, 200, {
        ok: true,
        mode: 'MOCK_PROTOTYPE',
        maskedAadhaar: `XXXX-XXXX-${last4}`,
        testOtpHint: testOtp,
      });
    }

    if (req.method === 'POST' && pathname === '/api/citizen/auth/login-otp/verify') {
      const body = await readJsonBody(req);
      const aadhaarRef = String(body.aadhaarRef || '').trim();
      const otp = String(body.otp || '').trim();
      const rememberMe = Boolean(body.rememberMe);
      const record = loginOtpStore.get(aadhaarRef);
      if (!record || Date.now() > record.expiresAt) {
        return sendJson(req, res, 400, { error: 'otp_expired' });
      }
      if (record.attempts >= 5) {
        loginOtpStore.delete(aadhaarRef);
        return sendJson(req, res, 429, { error: 'rate_limited' });
      }
      const inputHash = crypto.createHmac('sha256', SESSION_SECRET).update(otp).digest('hex');
      if (!/^\d{6}$/.test(otp) || inputHash !== record.otpHash) {
        record.attempts += 1;
        return sendJson(req, res, 401, { error: 'invalid_otp' });
      }
      loginOtpStore.delete(aadhaarRef);
      const user = db.users.find((u) => u.id === record.userId);
      if (!user) return sendJson(req, res, 404, { error: 'account_not_found' });

      const maxAgeSec = rememberMe ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
      const token = signSession({
        id: user.id,
        name: user.name,
        phone: user.phone,
        sv: user.sessionVersion || 1,
        exp: Date.now() + maxAgeSec * 1000,
      });
      const cookieAttrs = buildSessionCookie(
        req,
        SESSION_COOKIE,
        token,
        rememberMe ? maxAgeSec : undefined
      );
      return sendJson(
        req,
        res,
        200,
        { id: user.id, name: user.name },
        { 'Set-Cookie': cookieAttrs }
      );
    }

    // Citizen Login Method B: Aadhaar (or Phone/Email) + Password
    if (req.method === 'POST' && pathname === '/api/citizen/auth/login') {
      const body = await readJsonBody(req);
      const aadhaarRef = String(body.aadhaarRef || '').trim();
      const identifier = String(body.identifier || body.phone || '').trim();
      const password = String(body.password || body.passcode || '');
      const rememberMe = Boolean(body.rememberMe);

      const lookupKey = aadhaarRef || identifier.toLowerCase();
      if (!lookupKey || !password) {
        return sendJson(req, res, 400, { error: 'Invalid credentials' });
      }
      if (!checkRateLimit(`login:${lookupKey}`, 10, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'Too many login attempts' });
      }

      const user = aadhaarRef
        ? db.users.find((u) => u.aadhaarRef === aadhaarRef)
        : db.users.find(
            (u) =>
              u.phone === identifier ||
              (u.email && u.email.toLowerCase() === identifier.toLowerCase())
          );

      if (!user || !verifyPassword(password, user.passwordHash)) {
        return sendJson(req, res, 401, { error: 'Invalid credentials' });
      }

      const maxAgeSec = rememberMe ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
      const token = signSession({
        id: user.id,
        name: user.name,
        phone: user.phone,
        sv: user.sessionVersion || 1,
        exp: Date.now() + maxAgeSec * 1000,
      });

      const cookieAttrs = buildSessionCookie(
        req,
        SESSION_COOKIE,
        token,
        rememberMe ? maxAgeSec : undefined
      );

      return sendJson(
        req,
        res,
        200,
        { id: user.id, name: user.name },
        { 'Set-Cookie': cookieAttrs }
      );
    }

    // Citizen Logout (invalidates server token + clears cookie)
    if (req.method === 'POST' && pathname === '/api/citizen/auth/logout') {
      const token = getSessionToken(req);
      if (token) revokedSessionTokens.add(token);
      return sendJson(
        req,
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
        }
      );
    }

    // Current Session Check
    if (req.method === 'GET' && pathname === '/api/citizen/auth/me') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      return sendJson(req, res, 200, { id: sessionUser.id, name: sessionUser.name });
    }

    // Forgot Password (Mock Prototype Verification Flow)
    if (req.method === 'POST' && pathname === '/api/citizen/auth/forgot-password/request-otp') {
      const body = await readJsonBody(req);
      const identifier = String(body.identifier || '').trim();
      if (!identifier) return sendJson(req, res, 400, { error: 'Identifier required' });
      if (!checkRateLimit(`fp:${identifier.toLowerCase()}`, 5, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'Too many requests' });
      }
      const user = db.users.find(
        (u) =>
          u.phone === identifier ||
          (u.email && u.email.toLowerCase() === identifier.toLowerCase())
      );
      if (!user) {
        return sendJson(req, res, 404, { error: 'Account not found' });
      }
      const testOtp = '123456';
      const otpHash = crypto.createHmac('sha256', SESSION_SECRET).update(testOtp).digest('hex');
      forgotOtpStore.set(identifier.toLowerCase(), {
        userId: user.id,
        otpHash,
        verified: false,
        attempts: 0,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      return sendJson(req, res, 200, {
        ok: true,
        mode: 'MOCK_PROTOTYPE',
        testOtpHint: testOtp,
      });
    }

    if (req.method === 'POST' && pathname === '/api/citizen/auth/forgot-password/verify-otp') {
      const body = await readJsonBody(req);
      const identifier = String(body.identifier || '').trim().toLowerCase();
      const otp = String(body.otp || '').trim();
      const record = forgotOtpStore.get(identifier);
      if (!record || Date.now() > record.expiresAt) {
        return sendJson(req, res, 400, { error: 'OTP expired or not requested' });
      }
      if (record.attempts >= 5) {
        forgotOtpStore.delete(identifier);
        return sendJson(req, res, 429, { error: 'Maximum attempts exceeded' });
      }
      const inputHash = crypto.createHmac('sha256', SESSION_SECRET).update(otp).digest('hex');
      if (!/^\d{6}$/.test(otp) || inputHash !== record.otpHash) {
        record.attempts += 1;
        return sendJson(req, res, 400, { error: 'Invalid OTP' });
      }
      record.verified = true;
      return sendJson(req, res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/citizen/auth/forgot-password/reset') {
      const body = await readJsonBody(req);
      const identifier = String(body.identifier || '').trim().toLowerCase();
      const newPassword = String(body.newPassword || '');
      const confirmPassword = String(body.confirmPassword || '');
      const record = forgotOtpStore.get(identifier);
      if (!record || !record.verified || Date.now() > record.expiresAt) {
        return sendJson(req, res, 403, { error: 'Verification required' });
      }
      if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
        return sendJson(req, res, 400, { error: 'weak_password' });
      }
      if (newPassword !== confirmPassword) {
        return sendJson(req, res, 400, { error: 'password_mismatch' });
      }
      const user = db.users.find((u) => u.id === record.userId);
      if (!user) return sendJson(req, res, 404, { error: 'Account not found' });
      user.passwordHash = hashPassword(newPassword);
      user.sessionVersion = (user.sessionVersion || 1) + 1;
      saveDb(db);
      forgotOtpStore.delete(identifier);
      return sendJson(req, res, 200, { ok: true });
    }

    // Alerts
    if (req.method === 'GET' && pathname === '/api/citizen/alerts') {
      return sendJson(req, res, 200, db.alerts);
    }
    if (req.method === 'GET' && pathname === '/api/citizen/alerts/history') {
      return sendJson(req, res, 200, db.alertHistory);
    }

    // Shelters & Recovery Map
    if (req.method === 'GET' && pathname === '/api/citizen/shelters') {
      return sendJson(req, res, 200, db.shelters);
    }
    if (req.method === 'GET' && pathname === '/api/citizen/recovery-reports') {
      return sendJson(req, res, 200, db.recoveryReports);
    }
    if (req.method === 'GET' && pathname === '/api/citizen/map-layers') {
      const now = new Date().toISOString();
      const recoveryFeatures = (db.recoveryReports || [])
        .filter((r) => typeof r.latitude === 'number' && typeof r.longitude === 'number' && !r.isPersonalPrivate)
        .map((r) => ({
          id: r.id,
          layer: 'recovery',
          title: r.title,
          description: r.description,
          locality: r.locality || 'Odisha',
          latitude: r.latitude,
          longitude: r.longitude,
          severity: r.status === 'resolved' ? 'low' : 'medium',
          verificationTier: r.verificationTier || 'unverified',
          categoryLabel: r.assignedDepartment || 'Recovery',
          isDemoData: r.id === 'rec-1' || r.id === 'rec-2',
          sourceName:
            r.id === 'rec-1' || r.id === 'rec-2'
              ? 'Demo Recovery Seed'
              : 'Citizen Recovery Report',
          lastUpdated: r.updatedAt || r.submittedAt || now,
        }));

      const illustrativeLayers = [
        {
          id: 'demo-flood-1',
          layer: 'flood',
          title: 'Mahanadi Delta Low-Lying Waterlogging (Demo)',
          titleOr: 'ମହାନଦୀ ଡେଲ୍ଟା ନିଚ୍ଚା ଅଞ୍ଚଳ ଜଳବନ୍ଦୀ (ନମୁନା)',
          description:
            'Illustrative flood-prone pocket along deltaic embankments. Follow official OSDMA advisories.',
          descriptionOr:
            'ଡେଲ୍ଟା କେନାଲ କୂଳର ନମୁନା ଜଳମଗ୍ନ ଅଞ୍ଚଳ। ସର୍ବଦା ସରକାରୀ OSDMA ସୂଚନା ଅନୁସରଣ କରନ୍ତୁ।',
          locality: 'Kendrapara Delta',
          latitude: 20.52,
          longitude: 86.65,
          radiusPx: 74,
          severity: 'high',
          categoryLabel: 'Flood Zone',
          categoryLabelOr: 'ବନ୍ୟା ଅଞ୍ଚଳ',
          isDemoData: true,
          sourceName: 'Illustrative Demo Data',
          lastUpdated: now,
        },
        {
          id: 'demo-flood-2',
          layer: 'flood',
          title: 'Puri Coastal Backwater Inundation Zone (Demo)',
          titleOr: 'ପୁରୀ ଉପକୂଳ ଜଳବନ୍ଦୀ ଅଞ୍ଚଳ (ନମୁନା)',
          description: 'Illustrative coastal drainage waterlogging area.',
          descriptionOr: 'ଉପକୂଳ ନିଚ୍ଚା ୱାର୍ଡ ନିକଟରେ ନମୁନା ଜଳବନ୍ଦୀ ଅଞ୍ଚଳ।',
          locality: 'Konark – Gop Belt, Puri',
          latitude: 19.93,
          longitude: 86.08,
          radiusPx: 64,
          severity: 'medium',
          categoryLabel: 'Flood Zone',
          categoryLabelOr: 'ବନ୍ୟା ଅଞ୍ଚଳ',
          isDemoData: true,
          sourceName: 'Illustrative Demo Data',
          lastUpdated: now,
        },
        {
          id: 'demo-warn-1',
          layer: 'warnings',
          title: 'Coastal Wind & Squall Advisory Zone (Demo)',
          titleOr: 'ଉପକୂଳ ପବନ ସତର୍କତା ଅଞ୍ଚଳ (ନମୁନା)',
          description: 'Illustrative coastal warning boundary for demonstration.',
          descriptionOr: 'ପ୍ରଦର୍ଶନ ପାଇଁ ନମୁନା ଉପକୂଳ ସତର୍କତା ସୀମା।',
          locality: 'Puri – Jagatsinghpur Coast',
          latitude: 20.12,
          longitude: 86.25,
          radiusPx: 88,
          severity: 'high',
          categoryLabel: 'Warning Zone',
          categoryLabelOr: 'ସତର୍କତା ଅଞ୍ଚଳ',
          isDemoData: true,
          sourceName: 'Illustrative Demo Data',
          lastUpdated: now,
        },
        {
          id: 'demo-hazard-1',
          layer: 'hazards',
          title: 'Fallen Tree Across Approach Road (Demo)',
          titleOr: 'ରାସ୍ତାରେ ପଡ଼ିଥିବା ଗଛ (ନମୁନା)',
          description: 'Illustrative road blockage hazard waiting for ODRAF/Forest clearance.',
          descriptionOr: 'ODRAF/ବନ ବିଭାଗ ସଫା ପାଇଁ ଅପେକ୍ଷାରତ ନମୁନା ରାସ୍ତା ଅବରୋଧ।',
          locality: 'Nimapada, Puri',
          latitude: 20.06,
          longitude: 86.01,
          severity: 'high',
          categoryLabel: 'Fallen Tree',
          categoryLabelOr: 'ପଡ଼ିଥିବା ଗଛ',
          isDemoData: true,
          sourceName: 'Illustrative Demo Data',
          lastUpdated: now,
        },
      ];

      return sendJson(req, res, 200, [...illustrativeLayers, ...recoveryFeatures]);
    }
    if (req.method === 'GET' && pathname === '/api/citizen/safety-guides') {
      return sendJson(req, res, 200, []);
    }

    // AI Photo Verification (Login required for Personal Damage Report)
    if (req.method === 'POST' && pathname === '/api/citizen/damage-reports/analyze-photo') {
      if (!sessionUser) return sendJson(req, res, 401, { available: false, error: 'Unauthorized' });
      const buf = await readBodyBuffer(req);
      const { fields, files } = parseMultipart(buf, req.headers['content-type']);
      const photo = files[0];
      if (!photo) {
        return sendJson(req, res, 400, { available: false, error: 'Photo is required' });
      }
      if (!detectSafeImageExt(photo.buffer)) {
        return sendJson(req, res, 400, {
          available: false,
          validFormat: false,
          error: 'Unsupported or invalid image file',
        });
      }
      let reportLocation = null;
      try {
        if (fields.location) reportLocation = JSON.parse(fields.location);
      } catch {
        // Ignore malformed location
      }
      const advice = await verifyPhotoWithAi({
        buffer: photo.buffer,
        mimeType: photo.mimeType,
        fileName: photo.fileName,
        category: fields.category || 'other',
        description: String(fields.description || fields.whatHappened || '').trim(),
        reportLocation,
        knownHashes: db.photoHashes || {},
      });
      // Return citizen-safe metadata (do not expose raw GPS coordinates)
      return sendJson(req, res, 200, {
        ...advice,
        exif: {
          gpsStatus: advice.exif?.gpsStatus ?? 'GPS_NOT_FOUND',
          gpsDetected: advice.exif?.gpsDetected ?? false,
          capturedAt: advice.exif?.capturedAt ?? null,
          metadataStatus: advice.exif?.metadataStatus ?? 'missing',
        },
      });
    }

    // Submit Personal Damage Report (Login required + AI verification + department routing)
    if (req.method === 'POST' && pathname === '/api/citizen/damage-reports') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      if (!checkRateLimit(`dmg-submit:${sessionUser.id}`, 30, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'Too many report submissions. Please wait a moment.' });
      }
      const buf = await readBodyBuffer(req);
      const { fields, files } = parseMultipart(buf, req.headers['content-type']);

      const clientRequestId = String(fields.clientRequestId || '').trim();
      if (clientRequestId) {
        const existing = db.reports.find(
          (r) =>
            r.category === 'damage' &&
            r.ownerId === sessionUser.id &&
            r.clientRequestId === clientRequestId
        );
        if (existing) {
          return sendJson(req, res, 200, {
            referenceId: existing.referenceId,
            submittedAt: existing.submittedAt,
            status: existing.status,
            assignedDepartment: existing.assignedDepartment,
            departmentCode: existing.departmentCode,
            aiVerification: existing.aiVerification,
            deduplicated: true,
          });
        }
      }

      const category = String(fields.category || '').trim() || 'other';
      let location = { mode: 'manual', locality: 'Odisha' };
      try {
        if (fields.location) location = JSON.parse(fields.location);
      } catch {
        // Ignore malformed location
      }
      const whatHappened = String(fields.whatHappened || '').trim();
      if (!whatHappened) {
        return sendJson(req, res, 400, { error: 'Damage description is required.' });
      }
      const whereHappened = String(fields.whereHappened || location.locality || 'Odisha').trim();
      const requireGeotaggedPhoto =
        fields.requireGeotaggedPhoto === 'true' ||
        ['house_shelter', 'crop_agriculture', 'livestock_poultry'].includes(category);

      let personalLossDetails = null;
      try {
        if (fields.personalLossDetails) {
          personalLossDetails = JSON.parse(fields.personalLossDetails);
        }
      } catch {
        personalLossDetails = null;
      }

      if (requireGeotaggedPhoto && files.length === 0) {
        return sendJson(req, res, 400, {
          error: 'At least one geotagged damage photo is required for this report.',
        });
      }

      for (const f of files) {
        if (!detectSafeImageExt(f.buffer)) {
          return sendJson(req, res, 400, { error: 'Unsupported or invalid image file' });
        }
      }

      const now = new Date().toISOString();
      const referenceId = makeRef('DMG');
      const reportId = makeUniqueId('rep');

      let aiResult = null;
      const evidence = [];
      if (files.length > 0) {
        aiResult = await verifyPhotoWithAi({
          buffer: files[0].buffer,
          mimeType: files[0].mimeType,
          fileName: files[0].fileName,
          category,
          description: whatHappened,
          reportLocation: location,
          knownHashes: db.photoHashes || {},
        });

        const exifHasGps =
          typeof aiResult?.exif?.latitude === 'number' &&
          typeof aiResult?.exif?.longitude === 'number';
        const metaLat = personalLossDetails?.photoEvidenceMeta?.latitude;
        const metaLon = personalLossDetails?.photoEvidenceMeta?.longitude;
        const metaHasGps =
          typeof metaLat === 'number' &&
          Number.isFinite(metaLat) &&
          typeof metaLon === 'number' &&
          Number.isFinite(metaLon);
        const locHasGps =
          typeof location?.latitude === 'number' &&
          Number.isFinite(location.latitude) &&
          typeof location?.longitude === 'number' &&
          Number.isFinite(location.longitude);

        if (requireGeotaggedPhoto && !exifHasGps && !metaHasGps && !locHasGps) {
          return sendJson(req, res, 400, {
            error:
              'Usable GPS location is required with your photo evidence. Please enable location permission or upload a geotagged photo.',
          });
        }
        if (aiResult.hash) {
          db.photoHashes[aiResult.hash] = {
            at: now,
            referenceId,
            structuralBins: aiResult.structuralBins,
            sizeBytes: aiResult.sizeBytes,
          };
        }
        fs.mkdirSync(DAMAGE_UPLOADS_DIR, { recursive: true });
        files.forEach((f, idx) => {
          const ext = detectSafeImageExt(f.buffer) || 'jpg';
          const safeName = `${referenceId}-photo-${idx + 1}.${ext}`;
          fs.writeFileSync(path.join(DAMAGE_UPLOADS_DIR, safeName), f.buffer);
          evidence.push({
            fileName: safeName,
            mimeType: f.mimeType,
            sizeBytes: f.buffer.length,
            uploadedAt: now,
            storageDir: 'damage',
          });
        });
      }

      const finalCategory =
        category === 'other' && aiResult?.suggestedCategory ? aiResult.suggestedCategory : category;
      const dept = resolveDepartment(finalCategory);
      const ownerId = sessionUser?.id || 'guest';

      const evidenceVerification = aiResult
        ? {
            exif: aiResult.exif,
            reportLocation: {
              locality: whereHappened,
              latitude: typeof location.latitude === 'number' ? location.latitude : null,
              longitude: typeof location.longitude === 'number' ? location.longitude : null,
            },
            locationComparison: aiResult.locationComparison,
            aiAnalysis: aiResult.aiAnalysis,
            aiAuthenticity: aiResult.aiAuthenticity,
            checksSummary: aiResult.checksSummary,
            duplicateInfo: aiResult.duplicateInfo,
            assessment: aiResult.assessment,
            verificationHistory: [
              {
                actor: 'system',
                action: 'automated_advisory_check',
                result: aiResult.assessment?.result || 'Needs Review',
                timestamp: now,
              },
            ],
            staffDecision: null,
          }
        : null;

      const newReport = {
        id: reportId,
        ownerId,
        assignedQueueRole: ownerId === 'guest' ? 'Operations Officer' : 'Administrator',
        clientRequestId: clientRequestId || undefined,
        referenceId,
        category: 'damage',
        damageCategory: finalCategory,
        title: `${finalCategory.replace('_', ' ').toUpperCase()} — ${whereHappened}`,
        description: whatHappened,
        submittedAt: now,
        updatedAt: now,
        status: 'forwarded',
        locationLabel: whereHappened,
        latitude: location.latitude,
        longitude: location.longitude,
        personalLossDetails: personalLossDetails || undefined,
        assignedDepartment: dept.name,
        departmentCode: dept.code,
        evidence,
        evidenceVerification,
        aiVerification: aiResult
          ? {
              verified: Boolean(aiResult.available && aiResult.relevant && aiResult.clarityOk),
              confidence: aiResult.confidence,
              severity: aiResult.severity,
              source: aiResult.verificationSource,
              summary: aiResult.message,
              assessmentResult: aiResult.assessment?.result,
            }
          : {
              verified: false,
              summary: 'Submitted without photo; routed by citizen-selected category.',
            },
        timeline: [
          {
            status: 'submitted',
            timestamp: now,
            explanation: 'Damage report received by Odisha Disaster Connect.',
          },
          {
            status: 'forwarded',
            timestamp: now,
            explanation: aiResult
              ? `Advisory Evidence Check (${aiResult.assessment?.result || 'Needs Review'}): ${aiResult.message} Dispatched to ${dept.name} (${dept.code}).`
              : `Automatically routed to ${dept.name} (${dept.code}).`,
          },
        ],
      };
      applyAiPriorityToReport(newReport, await assessReportPriorityWithGemini(newReport, 1));
      newReport.aiAssistant = await analyzeReportWithAiAssistant(newReport, 1);
      if (newReport.aiPriority?.level === 'critical') {
        newReport.escalatedToBoth = true;
      }
      recordNotification(db, {
        kind: 'submission_ack',
        channel: 'personal',
        ownerId: newReport.ownerId,
        reportId: newReport.id,
        referenceId: newReport.referenceId,
        area: newReport.locationLabel || 'Odisha',
        titleEn: `Personal Report Submitted (${newReport.referenceId})`,
        titleOr: `ବ୍ୟକ୍ତିଗତ ରିପୋର୍ଟ ଦାଖଲ ହୋଇଛି (${newReport.referenceId})`,
        messageEn: `Your ${newReport.damageCategory || newReport.category} report was received and assigned for officer review.`,
        messageOr: `ଆପଣଙ୍କ ରିପୋର୍ଟ ଗ୍ରହଣ କରାଯାଇଛି ଏବଂ ଅଧିକାରୀଙ୍କ ସମୀକ୍ଷା ପାଇଁ ପଠାଯାଇଛି।`,
        deliveryStatus: 'recorded_acknowledgement',
      });

      db.reports.unshift(newReport);

      if (
        !personalLossDetails &&
        typeof location.latitude === 'number' &&
        typeof location.longitude === 'number'
      ) {
        db.recoveryReports.unshift({
          id: `rec-${Date.now()}`,
          referenceId,
          category: finalCategory,
          title: newReport.title,
          description: whatHappened,
          locality: whereHappened,
          latitude: location.latitude,
          longitude: location.longitude,
          status: 'verified',
          verificationTier: aiResult?.relevant ? 'verified' : 'unverified',
          assignedDepartment: dept.name,
          departmentCode: dept.code,
          submittedAt: now,
          updatedAt: now,
        });
      }

      saveDb(db);
      return sendJson(req, res, 201, {
        referenceId,
        submittedAt: now,
        status: newReport.status,
        assignedDepartment: dept.name,
        departmentCode: dept.code,
        aiVerification: newReport.aiVerification,
      });
    }

    // Local / Free AI Image Authenticity Check Endpoint
    if (req.method === 'POST' && pathname === '/api/citizen/photos/check-authenticity') {
      const buf = await readBodyBuffer(req);
      const { files } = parseMultipart(buf, req.headers['content-type']);
      const photo = files[0];
      if (!photo) {
        return sendJson(req, res, 400, { error: 'Photo is required' });
      }
      if (photo.buffer.length > 5 * 1024 * 1024) {
        return sendJson(req, res, 400, { error: 'Photo exceeds 5 MB limit' });
      }
      const ext = detectSafeImageExt(photo.buffer);
      if (!ext) {
        return sendJson(req, res, 400, { error: 'Unsupported or invalid image file' });
      }
      const mimeMap = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
      const result = await assessAiImageAuthenticity({
        buffer: photo.buffer,
        mimeType: mimeMap[ext] || photo.mimeType,
        fileName: photo.fileName,
      });
      return sendJson(req, res, 200, result);
    }

    // Guest Emergency Photo Pre-Submit Validation (No login required)
    if (req.method === 'POST' && pathname === '/api/citizen/emergency-reports/validate-photo') {
      const buf = await readBodyBuffer(req);
      const { fields, files } = parseMultipart(buf, req.headers['content-type']);
      const photo = files[0];
      if (!photo) {
        return sendJson(req, res, 400, { available: false, validFormat: false, error: 'Photo is required' });
      }
      if (photo.buffer.length > 5 * 1024 * 1024) {
        return sendJson(req, res, 400, { available: false, validFormat: false, error: 'Photo exceeds 5 MB limit' });
      }
      if (!detectSafeImageExt(photo.buffer)) {
        return sendJson(req, res, 400, {
          available: false,
          validFormat: false,
          error: 'Unsupported or invalid image file',
        });
      }
      const advice = await verifyPhotoWithAi({
        buffer: photo.buffer,
        mimeType: photo.mimeType,
        fileName: photo.fileName,
        category: fields.category || 'other',
        description: String(fields.description || fields.whatHappened || '').trim(),
        verifyLocation: false,
        knownHashes: db.photoHashes || {},
      });
      const { exif: _exif, locationComparison: _locationComparison, ...safeAdvice } = advice;
      return sendJson(req, res, 200, {
        ...safeAdvice,
        acceptedForEmergencyReport: isEmergencyPhotoAccepted(advice),
        checksSummary: {
          imageQuality: advice.checksSummary?.imageQuality,
          duplicateDetection: advice.checksSummary?.duplicateDetection,
          aiGeneratedAnalysis: advice.checksSummary?.aiGeneratedAnalysis,
        },
      });
    }

    // Guest Emergency Report (No login required; supports multipart photo evidence)
    if (req.method === 'POST' && pathname === '/api/citizen/emergency-reports') {
      const clientIp = String(req.socket?.remoteAddress || 'unknown');
      if (!checkRateLimit(`emg-submit:${clientIp}`, 30, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'Too many emergency report submissions. Please wait a moment.' });
      }
      const contentType = req.headers['content-type'] || '';
      let category = 'other_urgent';
      let description = '';
      let clientRequestId = '';
      let location = { mode: 'manual', locality: 'Odisha' };
      let uploadedFiles = [];

      if (contentType.includes('multipart/form-data')) {
        const buf = await readBodyBuffer(req);
        const { fields, files } = parseMultipart(buf, contentType);
        category = String(fields.category || 'other_urgent');
        description = String(fields.description || '').trim();
        clientRequestId = String(fields.clientRequestId || '').trim();
        try {
          if (fields.location) location = JSON.parse(fields.location);
        } catch {
          // Ignore malformed location JSON
        }
        uploadedFiles = files;
      } else {
        const body = await readJsonBody(req);
        category = String(body.category || 'other_urgent');
        description = String(body.description || '').trim();
        clientRequestId = String(body.clientRequestId || '').trim();
        location = body.location || { mode: 'manual', locality: 'Odisha' };
      }

      if (clientRequestId) {
        const existing = db.reports.find(
          (r) => r.category === 'emergency' && r.clientRequestId === clientRequestId
        );
        if (existing) {
          return sendJson(req, res, 200, {
            referenceId: existing.referenceId,
            submittedAt: existing.submittedAt,
            status: existing.status,
            assignedDepartment: existing.assignedDepartment,
            departmentCode: existing.departmentCode,
            photoCount: Array.isArray(existing.evidence) ? existing.evidence.length : 0,
            deduplicated: true,
          });
        }
      }

      if (!description) {
        return sendJson(req, res, 400, { error: 'Description is required' });
      }
      if (uploadedFiles.length > 3) {
        return sendJson(req, res, 400, { error: 'Maximum 3 photos allowed per report' });
      }

      const maxBytes = 5 * 1024 * 1024;
      const validatedPhotos = [];
      for (const f of uploadedFiles) {
        if (f.buffer.length > maxBytes) {
          return sendJson(req, res, 400, { error: 'Photo exceeds 5 MB limit' });
        }
        const ext = detectSafeImageExt(f.buffer);
        if (!ext) {
          return sendJson(req, res, 400, { error: 'Unsupported or invalid image file' });
        }
        validatedPhotos.push({ ext, mimeType: f.mimeType, buffer: f.buffer });
      }

      const deptMap = {
        trapped_rescue: { code: 'DEPT-ODRAF', name: 'ODRAF / Fire & Rescue Control Room' },
        flood_water: { code: 'DEPT-DEOC', name: 'District Emergency Operations Centre (DEOC)' },
        electric_hazard: { code: 'DEPT-ENERGY', name: 'TPCODL / Energy & Power Restoration Wing' },
        road_blocked: { code: 'DEPT-PWD-ROADS', name: 'PWD / Rural Works Road Clearance Division' },
        medical_emergency: { code: 'DEPT-HEALTH-108', name: '108 Emergency Medical & Ambulance Desk' },
        fire_hazard: { code: 'DEPT-FIRE', name: 'Odisha Fire & Emergency Services' },
        lightning_storm: { code: 'DEPT-DEOC', name: 'District Emergency Operations Centre (DEOC)' },
        other_urgent: { code: 'DEPT-DEOC', name: 'District Emergency Operations Centre (DEOC)' },
      };
      const dept = deptMap[category] || deptMap.other_urgent;
      const now = new Date().toISOString();
      const referenceId = makeRef('EMG');

      const acceptedPhotos = [];
      let rejectedPhotoCount = 0;
      db.photoHashes ||= {};
      const candidateHashes = { ...(db.photoHashes || {}) };
      for (const photo of validatedPhotos) {
        const analysis = await verifyPhotoWithAi({
          buffer: photo.buffer,
          mimeType: photo.mimeType,
          fileName: photo.fileName,
          category,
          description,
          knownHashes: candidateHashes,
          verifyLocation: false,
        });
        if (!isEmergencyPhotoAccepted(analysis)) {
          rejectedPhotoCount += 1;
          continue;
        }
        acceptedPhotos.push({ ...photo, analysis });
        if (analysis.hash) {
          candidateHashes[analysis.hash] = {
            at: now,
            referenceId,
            structuralBins: analysis.structuralBins,
            sizeBytes: analysis.sizeBytes,
          };
        }
      }

      const evidence = [];
      let emergencyAiResult = null;
      if (acceptedPhotos.length > 0) {
        fs.mkdirSync(EMERGENCY_UPLOADS_DIR, { recursive: true });
        acceptedPhotos.forEach((p, idx) => {
          const safeName = `${referenceId}-photo-${idx + 1}.${p.ext}`;
          fs.writeFileSync(path.join(EMERGENCY_UPLOADS_DIR, safeName), p.buffer);
          evidence.push({
            fileName: safeName,
            mimeType: p.mimeType,
            sizeBytes: p.buffer.length,
            uploadedAt: now,
            storageDir: 'emergency',
          });
          if (p.analysis.hash) {
            db.photoHashes[p.analysis.hash] = candidateHashes[p.analysis.hash];
          }
        });

        emergencyAiResult = acceptedPhotos[0].analysis;
      }

      const emergencyEvidenceVerification = emergencyAiResult
        ? {
            aiAnalysis: emergencyAiResult.aiAnalysis,
            aiAuthenticity: emergencyAiResult.aiAuthenticity,
            checksSummary: emergencyAiResult.checksSummary,
            duplicateInfo: emergencyAiResult.duplicateInfo,
            assessment: emergencyAiResult.assessment,
            verificationHistory: [
              {
                actor: 'system',
                action: 'automated_advisory_check',
                result: emergencyAiResult.assessment?.result || 'Needs Review',
                timestamp: now,
              },
            ],
            staffDecision: null,
          }
        : null;

      const report = {
        id: makeUniqueId('rep'),
        ownerId: sessionUser?.id || 'guest',
        assignedQueueRole: 'Operations Officer',
        clientRequestId: clientRequestId || undefined,
        referenceId,
        category: 'emergency',
        emergencyType: category,
        title: `Emergency Report (${category.replace(/_/g, ' ')}) — ${location.locality || 'Odisha'}`,
        description,
        submittedAt: now,
        updatedAt: now,
        status: 'received',
        locationLabel: location.locality || 'Odisha',
        latitude: location.latitude,
        longitude: location.longitude,
        assignedDepartment: dept.name,
        departmentCode: dept.code,
        evidence,
        evidenceVerification: emergencyEvidenceVerification,
        timeline: [
          {
            status: 'received',
            timestamp: now,
            explanation: `Urgent emergency report routed to ${dept.name} (${dept.code}).`,
          },
        ],
      };
      applyAiPriorityToReport(report, await assessReportPriorityWithGemini(report, 1));
      report.aiAssistant = await analyzeReportWithAiAssistant(report, 1);
      if (report.aiPriority?.level === 'critical') {
        report.escalatedToBoth = true;
      }
      recordNotification(db, {
        kind: 'submission_ack',
        channel: 'guest',
        ownerId: report.ownerId || 'guest',
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Emergency Report Received (${report.referenceId})`,
        titleOr: `ଜରୁରୀକାଳୀନ ରିପୋର୍ଟ ମିଳିଛି (${report.referenceId})`,
        messageEn: `Guest emergency report (${category}) at ${report.locationLabel || 'Odisha'} queued for Guest & Emergency Officer review.`,
        messageOr: `${report.locationLabel || 'ଓଡ଼ିଶା'} ରୁ ଜରୁରୀକାଳୀନ ରିପୋର୍ଟ ସମୀକ୍ଷା ପାଇଁ ପଠାଯାଇଛି।`,
        deliveryStatus: 'recorded_acknowledgement',
      });
      db.reports.unshift(report);
      syncAndPersistClusters(db);
      saveDb(db);
      return sendJson(req, res, 201, {
        referenceId,
        submittedAt: now,
        status: 'received',
        assignedDepartment: dept.name,
        departmentCode: dept.code,
        photoCount: evidence.length,
        rejectedPhotoCount,
        evidenceSummary: emergencyAiResult
          ? {
              aiAvailable: emergencyAiResult.aiAnalysis?.available ?? false,
              assessmentResult: emergencyAiResult.assessment?.result ?? 'Needs Review',
            }
          : null,
      });
    }

    // Staff Portal Authentication (Strictly isolated from citizen session)
    if (req.method === 'POST' && pathname === '/api/staff/auth/login') {
      const body = await readJsonBody(req);
      const isDemo = Boolean(body.demo);
      const demoRole = String(body.demoRole || body.role || '').trim();
      const staffIdInput = String(body.staffId || '').trim().toUpperCase();
      const passcodeInput = String(body.passcode || body.password || '');
      const rememberMe = Boolean(body.rememberMe);

      let staff = null;
      if (isDemo) {
        if (demoRole === 'Operations Officer' || demoRole === 'ops') {
          staff = STAFF_ACCOUNTS.find((s) => s.staffId === 'OPS001') || null;
        } else if (
          demoRole === 'Administrator' ||
          demoRole === 'admin' ||
          demoRole === 'Supervisor' ||
          demoRole === 'supervisor'
        ) {
          staff = STAFF_ACCOUNTS.find((s) => s.staffId === 'ADMIN001') || STAFF_ACCOUNTS[0];
        } else {
          return sendJson(req, res, 400, { error: 'Unknown demo staff role.' });
        }
      } else {
        if (!staffIdInput || !passcodeInput) {
          return sendJson(req, res, 400, { error: 'Staff ID and password are required.' });
        }
        if (!checkRateLimit(`stafflogin:${staffIdInput}`, 12, 10 * 60 * 1000)) {
          return sendJson(req, res, 429, { error: 'Too many login attempts.' });
        }
        staff = STAFF_ACCOUNTS.find(
          (s) => s.staffId === staffIdInput && verifyPassword(passcodeInput, s.passwordHash)
        );
      }

      if (!staff) {
        return sendJson(req, res, 401, { error: 'Invalid staff credentials.' });
      }

      const maxAgeSec = rememberMe ? 7 * 24 * 60 * 60 : 12 * 60 * 60;
      const token = signSession({
        id: staff.id,
        portal: 'staff',
        staffId: staff.staffId,
        name: staff.name,
        role: staff.role,
        exp: Date.now() + maxAgeSec * 1000,
      });

      const cookieAttrs = buildSessionCookie(
        req,
        STAFF_SESSION_COOKIE,
        token,
        rememberMe ? maxAgeSec : undefined
      );

      return sendJson(
        req,
        res,
        200,
        {
          id: staff.id,
          staffId: staff.staffId,
          name: staff.name,
          role: staff.role,
          department: staff.department,
          badgeId: staff.badgeId,
        },
        { 'Set-Cookie': cookieAttrs }
      );
    }

    if (req.method === 'POST' && pathname === '/api/staff/auth/logout') {
      const token = getStaffSessionToken(req);
      if (token) revokedSessionTokens.add(token);
      return sendJson(
        req,
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': `${STAFF_SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
        }
      );
    }

    if (req.method === 'GET' && pathname === '/api/staff/auth/me') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      return sendJson(req, res, 200, staffSessionUser);
    }

    // Staff Evidence Verification & Operations Endpoints (Authenticated staff access + role enforcement)
    const getRoleHydratedClusters = (role) => {
      const { changed } = syncAndPersistClusters(db);
      if (changed) saveDb(db);
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, role)
      );
      const allowedIds = new Set(allowedReports.map((r) => r.id));
      const hydrated = (db.incidentClusters || [])
        .filter((cl) => (cl.reportIds || []).some((rid) => allowedIds.has(rid)))
        .map((cl) => hydrateClusterWithReports(cl, allowedReports))
        .filter((cl) => cl.reportCount >= 2 || (cl.manualReportIds || []).length > 0 || cl.status !== 'potential_cluster');
      return {
        allowedReports,
        clusters: sortHydratedClusters(hydrated),
      };
    };

    if (req.method === 'POST' && pathname === '/api/staff/demo/seed') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const demoAllowed =
        process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEMO_MODE === 'true';
      if (!demoAllowed) {
        return sendJson(req, res, 403, { error: 'Demo seeding is disabled in production.' });
      }
      const now = new Date().toISOString();
      const samples = [
        {
          id: 'demo-rep-crit-1',
          referenceId: 'ODC-DEMO-CRIT-01',
          isDemoData: true,
          ownerId: 'guest',
          category: 'emergency',
          damageCategory: 'medical_emergency',
          title: 'DEMO: Medical Emergency — Puri Coast',
          description: 'Elderly person collapsed with breathing difficulty; urgent medical assistance requested.',
          status: 'submitted',
          locationLabel: 'Puri',
          district: 'Puri',
          latitude: 19.8135,
          longitude: 85.8312,
          submittedAt: now,
          updatedAt: now,
          evidence: [],
          timeline: [{ status: 'submitted', timestamp: now, explanation: 'Demo guest emergency report submitted.' }],
        },
        {
          id: 'demo-rep-shelter-1',
          referenceId: 'ODC-DEMO-SHLT-01',
          isDemoData: true,
          ownerId: 'guest',
          category: 'shelter_complaint',
          title: 'DEMO: Shelter Water & Food Shortage — Konark',
          description: 'Overcrowded cyclone shelter reporting drinking water and food shortage.',
          status: 'under_review',
          locationLabel: 'Konark',
          district: 'Puri',
          latitude: 19.8876,
          longitude: 86.0945,
          submittedAt: now,
          updatedAt: now,
          evidence: [],
          timeline: [{ status: 'under_review', timestamp: now, explanation: 'Demo shelter complaint queued for review.' }],
        },
        {
          id: 'demo-rep-bridge-1',
          referenceId: 'ODC-DEMO-BRG-01',
          isDemoData: true,
          ownerId: 'guest',
          category: 'damage',
          damageCategory: 'road_damage',
          title: 'DEMO: Bridge Approach Damage — Cuttack',
          description: 'Mahanadi bridge approach road cracked and unsafe for buses.',
          status: 'submitted',
          locationLabel: 'Cuttack',
          district: 'Cuttack',
          latitude: 20.4625,
          longitude: 85.883,
          submittedAt: now,
          updatedAt: now,
          evidence: [],
          timeline: [{ status: 'submitted', timestamp: now, explanation: 'Demo bridge damage report submitted.' }],
        },
        {
          id: 'demo-rep-bridge-2',
          referenceId: 'ODC-DEMO-BRG-02',
          isDemoData: true,
          ownerId: 'guest',
          category: 'damage',
          damageCategory: 'road_damage',
          title: 'DEMO: Bridge Approach Damage — Cuttack',
          description: 'Approach road of Mahanadi bridge damaged and traffic halted.',
          status: 'submitted',
          locationLabel: 'Cuttack',
          district: 'Cuttack',
          latitude: 20.4628,
          longitude: 85.8833,
          submittedAt: now,
          updatedAt: now,
          evidence: [],
          timeline: [{ status: 'submitted', timestamp: now, explanation: 'Demo bridge damage report submitted.' }],
        },
        {
          id: 'demo-rep-personal-1',
          referenceId: 'ODC-DEMO-PERS-01',
          isDemoData: true,
          ownerId: 'citizen-demo-1',
          category: 'damage',
          damageCategory: 'house_damage',
          title: 'DEMO: Personal House Damage — Khordha',
          description: 'Asbestos roof sheet damaged by cyclone wind; no immediate danger.',
          status: 'in_progress',
          ownershipStatus: 'in_progress',
          locationLabel: 'Khordha',
          district: 'Khordha',
          latitude: 20.186,
          longitude: 85.622,
          submittedAt: now,
          updatedAt: now,
          evidence: [],
          timeline: [
            { status: 'submitted', timestamp: now, explanation: 'Demo personal damage report submitted.' },
            { status: 'in_progress', timestamp: now, explanation: 'Assigned and work started by Case Officer.' },
          ],
        },
        {
          id: 'demo-rep-norm-1',
          referenceId: 'ODC-DEMO-NORM-01',
          isDemoData: true,
          ownerId: 'guest',
          category: 'damage',
          damageCategory: 'tree_damage',
          severity: 'minor',
          title: 'DEMO: Minor Tree Branch — Bhubaneswar',
          description: 'Fallen tree branch beside park lane, no immediate threat.',
          status: 'submitted',
          locationLabel: 'Bhubaneswar',
          district: 'Khordha',
          submittedAt: now,
          updatedAt: now,
          evidence: [],
          timeline: [{ status: 'submitted', timestamp: now, explanation: 'Demo minor report submitted.' }],
        },
      ];

      let seededCount = 0;
      for (const s of samples) {
        if (!db.reports.some((r) => r.id === s.id)) {
          applyAiPriorityToReport(s, computeRulePriority(s, 1));
          if (s.aiPriority?.level === 'critical') s.escalatedToBoth = true;
          db.reports.unshift(s);
          seededCount += 1;
        }
      }
      syncAndPersistClusters(db);
      saveDb(db);
      return sendJson(req, res, 200, { ok: true, seededCount });
    }

    if (req.method === 'POST' && pathname === '/api/staff/demo/reset') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const demoAllowed =
        process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEMO_MODE === 'true';
      if (!demoAllowed) {
        return sendJson(req, res, 403, { error: 'Demo reset is disabled in production.' });
      }
      const body = await readJsonBody(req);
      if (body.confirm !== true) {
        return sendJson(req, res, 400, { error: 'Explicit confirmation is required to reset demo data.' });
      }
      const demoIds = new Set((db.reports || []).filter((r) => r.isDemoData === true).map((r) => r.id));
      const beforeCount = (db.reports || []).length;
      db.reports = (db.reports || []).filter((r) => r.isDemoData !== true);
      const removedCount = beforeCount - db.reports.length;
      db.incidentClusters = (db.incidentClusters || [])
        .map((cl) => ({
          ...cl,
          reportIds: (cl.reportIds || []).filter((rid) => !demoIds.has(rid)),
        }))
        .filter((cl) => cl.reportIds.length > 0);
      saveDb(db);
      return sendJson(req, res, 200, { ok: true, removedCount });
    }

    if (req.method === 'GET' && pathname === '/api/staff/situation-overview') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const { allowedReports, clusters } = getRoleHydratedClusters(staffSessionUser.role);
      const filters = {
        dateRange: url.searchParams.get('dateRange') || 'all',
        category: url.searchParams.get('category') || 'all',
        priority: url.searchParams.get('priority') || 'all',
        status: url.searchParams.get('status') || 'all',
        area: url.searchParams.get('area') || 'all',
      };
      const overview = computeSituationOverview(
        allowedReports,
        clusters,
        filters,
        staffSessionUser.role
      );
      return sendJson(req, res, 200, overview);
    }

    if (req.method === 'POST' && pathname === '/api/staff/situation-overview/ai-brief') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      const { allowedReports, clusters } = getRoleHydratedClusters(staffSessionUser.role);
      const filters = {
        dateRange: String(body.dateRange || 'all'),
        category: String(body.category || 'all'),
        priority: String(body.priority || 'all'),
        status: String(body.status || 'all'),
        area: String(body.area || 'all'),
      };
      const overview = computeSituationOverview(
        allowedReports,
        clusters,
        filters,
        staffSessionUser.role
      );
      const brief = await generateAiSituationBrief(overview);
      return sendJson(req, res, 200, brief);
    }

    if (req.method === 'GET' && pathname === '/api/staff/hotspots') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      if (staffSessionUser.role !== 'Operations Officer') {
        return sendJson(req, res, 403, { error: 'Hazard Map is restricted to Guest & Emergency Report Officer' });
      }
      const { allowedReports, clusters } = getRoleHydratedClusters(staffSessionUser.role);
      const clusterMap = new Map();
      for (const cl of clusters) {
        for (const rid of cl.reportIds) clusterMap.set(rid, cl);
      }
      const reportSummaries = sortReportsByPriority(
        allowedReports.map((r) => buildStaffReportSummary(r, clusterMap))
      );
      const analysis = computeHotspotAnalysis(reportSummaries, clusters);
      return sendJson(req, res, 200, {
        ...analysis,
        clusters: clusters.map(({ memberReports, ...rest }) => rest),
        mappableReports: reportSummaries.filter(
          (r) =>
            r.category !== 'missing_person' &&
            typeof r.latitude === 'number' &&
            typeof r.longitude === 'number'
        ),
      });
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/hazard-map/') &&
      pathname.endsWith('/status')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      if (staffSessionUser.role !== 'Operations Officer') {
        return sendJson(req, res, 403, { error: 'Hazard Map updates are restricted to Guest & Emergency Report Officer' });
      }
      const id = decodeURIComponent(
        pathname.replace('/api/staff/hazard-map/', '').replace('/status', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Hazard report not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const nextStatus = String(body.status || '').trim().toLowerCase();
      const note = String(body.note || '').trim() || `Hazard status updated to ${nextStatus}`;
      if (!['verified', 'in_progress', 'resolved', 'rejected'].includes(nextStatus)) {
        return sendJson(req, res, 400, { error: 'Invalid hazard status' });
      }
      const now = new Date().toISOString();
      report.status = nextStatus;
      report.updatedAt = now;
      report.reviewedBy = staffSessionUser.name;
      report.timeline = report.timeline || [];
      report.timeline.push({
        status: nextStatus,
        timestamp: now,
        explanation: `${note} (Updated by ${staffSessionUser.name})`,
      });
      if (!report.evidenceVerification) {
        report.evidenceVerification = { verificationHistory: [], staffDecision: null };
      }
      report.evidenceVerification.verificationHistory = [
        ...(report.evidenceVerification.verificationHistory || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: `hazard_map_status: ${nextStatus}`,
          note,
          timestamp: now,
        },
      ];
      recordNotification(db, {
        kind: 'status_update',
        channel: 'guest',
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Hazard Status Updated: ${nextStatus.toUpperCase()} (${report.referenceId})`,
        titleOr: `ବିପଦ ସ୍ଥିତି ଅପଡେଟ୍: ${nextStatus.toUpperCase()}`,
        messageEn: note,
        messageOr: note,
        approvedBy: staffSessionUser.name,
        deliveryStatus: 'recorded_status_update',
      });
      syncVerifiedHazardToRecoveryReports(db, report);
      syncAndPersistClusters(db);
      saveDb(db);
      return sendJson(req, res, 200, { ok: true, id: report.id, status: report.status });
    }

    if (req.method === 'GET' && pathname === '/api/staff/notifications') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const all = Array.isArray(db.notifications) ? db.notifications : [];
      const filtered =
        staffSessionUser.role === 'Operations Officer'
          ? all.filter((n) => n.channel === 'guest' || n.kind === 'local_hazard_alert')
          : all.filter((n) => n.channel === 'personal');
      return sendJson(req, res, 200, filtered);
    }

    if (req.method === 'POST' && pathname === '/api/staff/notifications/publish') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      if (staffSessionUser.role !== 'Operations Officer') {
        return sendJson(req, res, 403, { error: 'Local hazard alerts are restricted to Guest & Emergency Report Officer' });
      }
      const body = await readJsonBody(req);
      const area = String(body.area || '').trim();
      const titleEn = String(body.titleEn || '').trim();
      const messageEn = String(body.messageEn || '').trim();
      const titleOr = String(body.titleOr || '').trim();
      const messageOr = String(body.messageOr || '').trim();
      const confirmedByHuman = Boolean(body.confirmedByHuman);

      if (!confirmedByHuman) {
        return sendJson(req, res, 400, {
          error: 'Explicit human review and confirmation is required before recording a local hazard alert.',
        });
      }
      if (!area || !titleEn || !messageEn) {
        return sendJson(req, res, 400, {
          error: 'Geographic area, English title, and English message are required.',
        });
      }

      const existingRecent = (db.notifications || []).find(
        (n) =>
          n.kind === 'local_hazard_alert' &&
          n.area === area &&
          n.titleEn === titleEn &&
          Date.now() - new Date(n.createdAt).getTime() < 30000
      );
      if (existingRecent) {
        return sendJson(req, res, 409, {
          error: 'Duplicate alert prevented: this alert was just recorded for this area.',
        });
      }

      const entry = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date().toISOString(),
        kind: 'local_hazard_alert',
        channel: 'guest',
        area,
        titleEn,
        titleOr: titleOr || titleEn,
        messageEn,
        messageOr: messageOr || messageEn,
        approvedBy: staffSessionUser.name,
        approvedStaffId: staffSessionUser.staffId,
        approvedRole: staffSessionUser.role,
        deliveryStatus: 'draft_preview_recorded',
        gatewayNote:
          'No external SMS/government CAP broadcast gateway is configured; recorded as an audited local hazard notification preview.',
      };
      if (!Array.isArray(db.notifications)) db.notifications = [];
      db.notifications.unshift(entry);
      saveDb(db);
      return sendJson(req, res, 201, entry);
    }

    if (req.method === 'GET' && pathname === '/api/staff/clusters') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const { allowedReports, clusters } = getRoleHydratedClusters(staffSessionUser.role);
      const clusterMap = new Map();
      for (const cl of clusters) {
        for (const rid of cl.reportIds) clusterMap.set(rid, cl);
      }
      const enrichedClusters = clusters.map((cl) => ({
        ...cl,
        reports: sortReportsByPriority(
          cl.reportIds
            .map((rid) => allowedReports.find((r) => r.id === rid))
            .filter(Boolean)
            .map((r) => buildStaffReportSummary(r, clusterMap))
        ),
      }));
      return sendJson(req, res, 200, enrichedClusters);
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/clusters/') &&
      pathname.endsWith('/confirm')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const cid = decodeURIComponent(
        pathname.replace('/api/staff/clusters/', '').replace('/confirm', '')
      );
      const cl = (db.incidentClusters || []).find((c) => c.id === cid);
      if (!cl) return sendJson(req, res, 404, { error: 'Cluster not found' });
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const allowedIds = new Set(allowedReports.map((r) => r.id));
      if (!(cl.reportIds || []).some((rid) => allowedIds.has(rid))) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const note = String(body.note || '').trim();
      const now = new Date().toISOString();
      cl.status = 'confirmed_incident';
      cl.updatedAt = now;
      cl.history = [
        ...(cl.history || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: 'cluster_confirmed',
          note: note || 'Staff confirmed related incident reports.',
          timestamp: now,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, hydrateClusterWithReports(cl, allowedReports));
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/clusters/') &&
      pathname.endsWith('/remove-report')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const cid = decodeURIComponent(
        pathname.replace('/api/staff/clusters/', '').replace('/remove-report', '')
      );
      const cl = (db.incidentClusters || []).find((c) => c.id === cid);
      if (!cl) return sendJson(req, res, 404, { error: 'Cluster not found' });
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const allowedIds = new Set(allowedReports.map((r) => r.id));
      if (!(cl.reportIds || []).some((rid) => allowedIds.has(rid))) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const reportId = String(body.reportId || '').trim();
      const reason = String(body.reason || '').trim() || 'Removed by staff as unrelated.';
      if (!reportId || !(cl.reportIds || []).includes(reportId)) {
        return sendJson(req, res, 400, { error: 'Report is not in this cluster.' });
      }
      const now = new Date().toISOString();
      cl.reportIds = cl.reportIds.filter((id) => id !== reportId);
      cl.manualReportIds = (cl.manualReportIds || []).filter((id) => id !== reportId);
      cl.excludedReportIds = Array.from(new Set([...(cl.excludedReportIds || []), reportId]));
      cl.updatedAt = now;
      cl.history = [
        ...(cl.history || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: 'report_removed_from_cluster',
          note: `Removed ${reportId}: ${reason}`,
          timestamp: now,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, hydrateClusterWithReports(cl, allowedReports));
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/clusters/') &&
      pathname.endsWith('/add-report')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const cid = decodeURIComponent(
        pathname.replace('/api/staff/clusters/', '').replace('/add-report', '')
      );
      const cl = (db.incidentClusters || []).find((c) => c.id === cid);
      if (!cl) return sendJson(req, res, 404, { error: 'Cluster not found' });
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const allowedIds = new Set(allowedReports.map((r) => r.id));
      const body = await readJsonBody(req);
      const reportId = String(body.reportId || '').trim();
      const reason = String(body.reason || '').trim() || 'Manually linked by staff.';
      if (!reportId || !allowedIds.has(reportId)) {
        return sendJson(req, res, 403, { error: 'Report not found or forbidden for current role.' });
      }
      if ((cl.reportIds || []).includes(reportId)) {
        return sendJson(req, res, 400, { error: 'Report is already in this cluster.' });
      }
      const now = new Date().toISOString();
      cl.reportIds = [...(cl.reportIds || []), reportId];
      cl.manualReportIds = Array.from(new Set([...(cl.manualReportIds || []), reportId]));
      cl.excludedReportIds = (cl.excludedReportIds || []).filter((id) => id !== reportId);
      cl.updatedAt = now;
      cl.history = [
        ...(cl.history || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: 'report_added_to_cluster',
          note: `Added ${reportId}: ${reason}`,
          timestamp: now,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, hydrateClusterWithReports(cl, allowedReports));
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/clusters/') &&
      pathname.endsWith('/update')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const cid = decodeURIComponent(
        pathname.replace('/api/staff/clusters/', '').replace('/update', '')
      );
      const cl = (db.incidentClusters || []).find((c) => c.id === cid);
      if (!cl) return sendJson(req, res, 404, { error: 'Cluster not found' });
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const allowedIds = new Set(allowedReports.map((r) => r.id));
      if (!(cl.reportIds || []).some((rid) => allowedIds.has(rid))) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const now = new Date().toISOString();
      const changes = [];
      if (typeof body.title === 'string' && body.title.trim()) {
        cl.manualTitle = body.title.trim().slice(0, 120);
        cl.title = cl.manualTitle;
        changes.push(`Renamed to "${cl.manualTitle}"`);
      }
      if (typeof body.category === 'string' && body.category.trim()) {
        cl.category = body.category.trim().slice(0, 40);
        changes.push(`Category set to ${cl.category}`);
      }
      if (typeof body.status === 'string' && body.status.trim()) {
        const st = body.status.trim().toLowerCase();
        if (!CLUSTER_STATUSES.includes(st)) {
          return sendJson(req, res, 400, { error: 'Invalid cluster status.' });
        }
        cl.status = st;
        changes.push(`Status set to ${st}`);
      }
      const note = typeof body.note === 'string' ? body.note.trim() : '';
      if (note) {
        cl.notes = [
          ...(cl.notes || []),
          {
            actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
            note,
            timestamp: now,
          },
        ];
        changes.push(`Note added: ${note}`);
      }
      if (changes.length === 0) {
        return sendJson(req, res, 400, { error: 'No valid cluster updates provided.' });
      }
      cl.updatedAt = now;
      cl.history = [
        ...(cl.history || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: 'cluster_updated',
          note: changes.join('; '),
          timestamp: now,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, hydrateClusterWithReports(cl, allowedReports));
    }

    if (req.method === 'GET' && pathname.startsWith('/api/staff/clusters/')) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const cid = decodeURIComponent(pathname.replace('/api/staff/clusters/', ''));
      const cl = (db.incidentClusters || []).find((c) => c.id === cid);
      if (!cl) return sendJson(req, res, 404, { error: 'Cluster not found' });
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const allowedIds = new Set(allowedReports.map((r) => r.id));
      if ((cl.reportIds || []).length > 0 && !(cl.reportIds || []).some((rid) => allowedIds.has(rid))) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const hydrated = hydrateClusterWithReports(cl, allowedReports);
      const clusterSet = new Set(hydrated.reportIds);
      const availableToAdd = sortReportsByPriority(
        allowedReports
          .filter((r) => !clusterSet.has(r.id) && !isResolvedStatus(r.status))
          .map((r) => buildStaffReportSummary(r, new Map()))
      ).slice(0, 20);
      return sendJson(req, res, 200, {
        ...hydrated,
        availableToAdd,
      });
    }

    if (req.method === 'GET' && pathname === '/api/staff/relief-applications') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      if (staffSessionUser.role !== 'Administrator') {
        return sendJson(req, res, 403, { error: 'Restricted to Citizen Personal Case Officer' });
      }
      return sendJson(req, res, 200, db.reliefApplications || []);
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/relief-applications/') &&
      pathname.endsWith('/status')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      if (staffSessionUser.role !== 'Administrator') {
        return sendJson(req, res, 403, { error: 'Restricted to Citizen Personal Case Officer' });
      }
      const id = decodeURIComponent(
        pathname.replace('/api/staff/relief-applications/', '').replace('/status', '')
      );
      const app = (db.reliefApplications || []).find((a) => a.id === id || a.referenceId === id);
      if (!app) return sendJson(req, res, 404, { error: 'Relief application not found' });
      const body = await readJsonBody(req);
      const nextStatus = String(body.status || '').trim().toLowerCase();
      const note = String(body.note || '').trim();
      const allowed = ['submitted', 'under_review', 'info_required', 'resolved', 'rejected'];
      if (!allowed.includes(nextStatus)) {
        return sendJson(req, res, 400, { error: 'Invalid relief application status.' });
      }
      const now = new Date().toISOString();
      app.status = nextStatus;
      app.updatedAt = now;
      app.reviewedBy = staffSessionUser.name;
      app.reviewedAt = now;
      if (note) app.staffNote = note;
      saveDb(db);
      return sendJson(req, res, 200, app);
    }

    if (req.method === 'GET' && pathname === '/api/staff/eligible-staff') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const list = STAFF_ACCOUNTS.map((s) => ({
        id: s.id,
        staffId: s.staffId,
        name: s.name,
        role: s.role,
        department: s.department,
        badgeId: s.badgeId,
      }));
      return sendJson(req, res, 200, list);
    }

    if (req.method === 'GET' && pathname === '/api/staff/operations-summary') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const todayStr = new Date().toISOString().slice(0, 10);
      let myAssignedCases = 0;
      let unassignedCriticalReports = 0;
      let inProgress = 0;
      let waitingForInformation = 0;
      let escalatedCases = 0;
      let resolvedToday = 0;

      for (const r of allowedReports) {
        const ownership = deriveOwnershipStatus(r);
        const closed = ['resolved', 'referred', 'closed'].includes(ownership) || r.status === 'rejected';
        const { effectivePriority } = getEffectivePriority(r, 1);

        if (!closed && r.assignment?.assignedStaffId === staffSessionUser.staffId) {
          myAssignedCases += 1;
        }
        if (!closed && ownership === 'unassigned' && effectivePriority === 'critical') {
          unassignedCriticalReports += 1;
        }
        if (ownership === 'in_progress') {
          inProgress += 1;
        }
        if (ownership === 'waiting_for_info') {
          waitingForInformation += 1;
        }
        if (!closed && (ownership === 'escalated' || r.escalatedToBoth)) {
          escalatedCases += 1;
        }
        if (
          (ownership === 'resolved' || ownership === 'referred' || ownership === 'closed') &&
          String(r.resolution?.resolvedAt || r.referral?.referredAt || r.updatedAt || '').slice(0, 10) === todayStr
        ) {
          resolvedToday += 1;
        }
      }

      return sendJson(req, res, 200, {
        myAssignedCases,
        unassignedCriticalReports,
        inProgress,
        waitingForInformation,
        escalatedCases,
        resolvedToday,
      });
    }

    if (req.method === 'GET' && pathname === '/api/staff/priority-stats') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const clusters = computeIncidentClusters(allowedReports);
      const clusterMap = new Map();
      for (const cl of clusters) {
        for (const rid of cl.reportIds) clusterMap.set(rid, cl);
      }
      const counts = { critical: 0, high: 0, medium: 0, normal: 0 };
      let totalOpen = 0;
      let reviewedCount = 0;
      let aiAssessedCount = 0;
      let ruleAssessedCount = 0;
      for (const r of allowedReports) {
        const summary = buildStaffReportSummary(r, clusterMap);
        const closed = ['resolved', 'rejected'].includes(String(r.status || '').toLowerCase());
        if (!closed) {
          totalOpen += 1;
          counts[summary.effectivePriority] = (counts[summary.effectivePriority] || 0) + 1;
        }
        if (r.reviewedBy || !['submitted', 'received', 'forwarded'].includes(r.status)) {
          reviewedCount += 1;
        }
        if (summary.aiPriority?.source === 'gemini') aiAssessedCount += 1;
        else ruleAssessedCount += 1;
      }
      return sendJson(req, res, 200, {
        role: staffSessionUser.role,
        counts,
        totalOpen,
        totalInQueue: allowedReports.length,
        reviewedCount,
        aiAssessedCount,
        ruleAssessedCount,
      });
    }

    if (req.method === 'GET' && pathname === '/api/staff/reports') {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const clusters = computeIncidentClusters(allowedReports);
      const clusterMap = new Map();
      for (const cl of clusters) {
        for (const rid of cl.reportIds) clusterMap.set(rid, cl);
      }
      const items = sortReportsByPriority(
        allowedReports.map((r) => buildStaffReportSummary(r, clusterMap))
      );
      const limitParam = Number(url.searchParams.get('limit') || 0);
      const offsetParam = Math.max(0, Number(url.searchParams.get('offset') || 0));
      if (limitParam > 0) {
        const sliced = items.slice(offsetParam, offsetParam + Math.min(limitParam, 200));
        return sendJson(req, res, 200, sliced, { 'X-Total-Count': String(items.length) });
      }
      return sendJson(req, res, 200, items);
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/reports/') &&
      pathname.endsWith('/assign')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(
        pathname.replace('/api/staff/reports/', '').replace('/assign', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const targetStaffId = String(body.targetStaffId || '').trim().toUpperCase();
      const reason = String(body.reason || '').trim();
      const targetStaff = STAFF_ACCOUNTS.find((s) => s.staffId === targetStaffId);
      if (!targetStaff) {
        return sendJson(req, res, 400, { error: 'Invalid target staff member.' });
      }
      const channel = getReportSubmissionChannel(report);
      const isUrgentEscalated = Boolean(report.escalatedToBoth || report.escalation);
      // Enforce permission: Operations Officer cannot assign normal personal reports; Administrator cannot assign normal guest reports unless escalated or supervisor reassign
      if (
        staffSessionUser.role === 'Operations Officer' &&
        targetStaff.role !== 'Operations Officer' &&
        !isUrgentEscalated
      ) {
        return sendJson(req, res, 403, {
          error: 'Guest Report Officer can only assign guest cases to Guest desk unless escalated.',
        });
      }
      if (
        channel === 'guest' &&
        targetStaff.role === 'Administrator' &&
        !isUrgentEscalated &&
        staffSessionUser.role !== 'Administrator'
      ) {
        return sendJson(req, res, 403, {
          error: 'Guest report cannot be assigned to Personal Case Officer without escalation.',
        });
      }

      const now = new Date().toISOString();
      if (
        report.assignment?.assignedStaffId === targetStaff.staffId &&
        !isResolvedStatus(report.status)
      ) {
        return sendJson(req, res, 409, {
          error: `Report is already assigned to ${targetStaff.name} (${targetStaff.staffId}).`,
        });
      }
      if (
        report.assignment?.assignedStaffId &&
        report.assignment.assignedStaffId !== targetStaff.staffId &&
        !body.reassign &&
        !isResolvedStatus(report.status)
      ) {
        return sendJson(req, res, 409, {
          error: `Report is already assigned to ${report.assignment.assignedStaffName} (${report.assignment.assignedStaffId}). Use explicit reassignment or transfer.`,
        });
      }
      report.assignment = {
        reportId: report.id,
        assignedStaffId: targetStaff.staffId,
        assignedStaffName: targetStaff.name,
        assignedStaffRole: targetStaff.role,
        assignedAt: now,
        assigningStaffId: staffSessionUser.staffId,
        assigningStaffName: staffSessionUser.name,
        reason: reason || undefined,
      };
      report.ownershipStatus = 'assigned';
      report.assignedQueueRole = targetStaff.role;
      if (['submitted', 'received', 'forwarded'].includes(report.status)) {
        report.status = 'under_review';
      }
      report.reviewedBy = staffSessionUser.name;
      report.reviewedAt = now;
      report.updatedAt = now;
      if (!report.evidenceVerification) {
        report.evidenceVerification = { verificationHistory: [], staffDecision: null };
      }
      report.evidenceVerification.verificationHistory = [
        ...(report.evidenceVerification.verificationHistory || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: `case_assigned -> ${targetStaff.name} (${targetStaff.staffId})`,
          note: reason || 'Assigned for review and action.',
          timestamp: now,
        },
      ];
      report.timeline = [
        ...(report.timeline || []),
        {
          status: report.status,
          timestamp: now,
          explanation: `Case assigned to ${targetStaff.name} (${targetStaff.staffId}) by ${staffSessionUser.name}${reason ? `: ${reason}` : '.'}`,
        },
      ];
      recordCitizenStatusNotification(db, report, staffSessionUser, 'review_started', reason);
      saveDb(db);
      return sendJson(req, res, 200, {
        ...sanitizeReportForStaffRole(report, staffSessionUser.role),
        ownershipStatus: deriveOwnershipStatus(report),
        assignment: report.assignment,
      });
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/reports/') &&
      pathname.endsWith('/case-action')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(
        pathname.replace('/api/staff/reports/', '').replace('/case-action', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const action = String(body.action || '').trim().toLowerCase();
      const note = String(body.note || '').trim();
      const reason = String(body.reason || '').trim();
      const now = new Date().toISOString();

      if (!report.evidenceVerification) {
        report.evidenceVerification = { verificationHistory: [], staffDecision: null };
      }

      const prevStatus = report.status;
      let auditAction = '';
      let auditNote = note || reason;
      let timelineExplanation = '';

      if (action === 'accept') {
        if (
          report.assignment?.assignedStaffId === staffSessionUser.staffId &&
          !isResolvedStatus(report.status)
        ) {
          return sendJson(req, res, 409, {
            error: 'Report is already assigned to you.',
          });
        }
        if (
          report.assignment?.assignedStaffId &&
          report.assignment.assignedStaffId !== staffSessionUser.staffId &&
          !isResolvedStatus(report.status)
        ) {
          return sendJson(req, res, 409, {
            error: `Report is already assigned to ${report.assignment.assignedStaffName} (${report.assignment.assignedStaffId}).`,
          });
        }
        report.assignment = {
          reportId: report.id,
          assignedStaffId: staffSessionUser.staffId,
          assignedStaffName: staffSessionUser.name,
          assignedStaffRole: staffSessionUser.role,
          assignedAt: now,
          assigningStaffId: staffSessionUser.staffId,
          assigningStaffName: staffSessionUser.name,
          reason: note || 'Accepted by staff member.',
        };
        report.ownershipStatus = 'assigned';
        if (['submitted', 'received', 'forwarded'].includes(report.status)) {
          report.status = 'under_review';
        }
        auditAction = 'case_accepted';
        timelineExplanation = `Case accepted by ${staffSessionUser.name} (${staffSessionUser.staffId}).`;
      } else if (action === 'start_working') {
        if (!report.assignment?.assignedStaffId) {
          report.assignment = {
            reportId: report.id,
            assignedStaffId: staffSessionUser.staffId,
            assignedStaffName: staffSessionUser.name,
            assignedStaffRole: staffSessionUser.role,
            assignedAt: now,
            assigningStaffId: staffSessionUser.staffId,
            assigningStaffName: staffSessionUser.name,
          };
        }
        report.ownershipStatus = 'in_progress';
        report.status = 'in_progress';
        auditAction = `work_started: ${prevStatus} -> in_progress`;
        timelineExplanation = `Work started by ${staffSessionUser.name}${note ? `: ${note}` : '.'}`;
      } else if (action === 'request_info') {
        if (!note) {
          return sendJson(req, res, 400, { error: 'Please specify what additional information is needed.' });
        }
        const channel = getReportSubmissionChannel(report);
        const guestNoContact = channel === 'guest' && !hasGuestContact(report);
        report.ownershipStatus = 'waiting_for_info';
        report.status = 'info_required';
        auditAction = `info_requested: ${prevStatus} -> info_required`;
        auditNote = guestNoContact
          ? `${note} [Note: Guest submission has no verified return contact; follow-up limited.]`
          : note;
        timelineExplanation = `Additional information requested by ${staffSessionUser.name}: ${note}`;
      } else if (action === 'escalate') {
        if (!reason) {
          return sendJson(req, res, 400, { error: 'An escalation reason is required.' });
        }
        const allowedEscStatuses = ['Pending', 'Escalated', 'Acknowledged', 'Failed'];
        const escalationStatus = allowedEscStatuses.includes(body.escalationStatus)
          ? body.escalationStatus
          : 'Escalated';
        const destination =
          String(body.destination || report.assignedDepartment || 'District Emergency Operations Centre (DEOC)').trim();
        const departmentCode = String(body.departmentCode || report.departmentCode || 'DEPT-DEOC').trim();
        const escalationReference = String(body.escalationReference || '').trim() || undefined;
        report.ownershipStatus = 'escalated';
        report.escalatedToBoth = true;
        report.escalation = {
          reason,
          note: note || undefined,
          destination,
          departmentCode,
          escalationStatus,
          escalationReference,
          escalatedByStaffId: staffSessionUser.staffId,
          escalatedByName: staffSessionUser.name,
          escalatedAt: now,
        };
        auditAction = 'case_escalated';
        auditNote = `[${escalationStatus}] ${destination}: ${reason}${escalationReference ? ` (Ref: ${escalationReference})` : ''}`;
        timelineExplanation = `Emergency escalated to ${destination} (${escalationStatus}) by ${staffSessionUser.name}: ${reason}`;
      } else if (action === 'update_escalation') {
        const allowedEscStatuses = ['Pending', 'Escalated', 'Acknowledged', 'Failed'];
        const escalationStatus = allowedEscStatuses.includes(body.escalationStatus)
          ? body.escalationStatus
          : 'Acknowledged';
        const escalationReference = String(body.escalationReference || '').trim() || undefined;
        report.escalation = {
          ...(report.escalation || {
            reason: 'Emergency escalation update',
            destination: report.assignedDepartment || 'District Emergency Operations Centre (DEOC)',
            departmentCode: report.departmentCode || 'DEPT-DEOC',
            escalatedByStaffId: staffSessionUser.staffId,
            escalatedByName: staffSessionUser.name,
            escalatedAt: now,
          }),
          escalationStatus,
          escalationReference: escalationReference || report.escalation?.escalationReference,
          note: note || report.escalation?.note,
          updatedAt: now,
          updatedByName: staffSessionUser.name,
        };
        auditAction = 'escalation_status_updated';
        auditNote = `Escalation status -> ${escalationStatus}${escalationReference ? ` (Ref: ${escalationReference})` : ''}`;
        timelineExplanation = `Escalation status updated to ${escalationStatus} by ${staffSessionUser.name}${escalationReference ? ` — Ref: ${escalationReference}` : ''}.`;
      } else if (action === 'resolve') {
        const resolutionDescription = String(body.resolutionDescription || note || '').trim();
        const actionTaken = String(body.actionTaken || '').trim();
        if (!resolutionDescription || !actionTaken) {
          return sendJson(req, res, 400, {
            error: 'Both resolution description and action taken are required.',
          });
        }
        report.ownershipStatus = 'resolved';
        report.status = 'resolved';
        report.resolution = {
          resolutionDescription,
          actionTaken,
          resolvedAt: now,
          resolvedByStaffId: staffSessionUser.staffId,
          resolvedByName: staffSessionUser.name,
        };
        auditAction = `case_resolved: ${prevStatus} -> resolved`;
        auditNote = `Action: ${actionTaken}. Summary: ${resolutionDescription}`;
        timelineExplanation = `Marked Resolved by ${staffSessionUser.name}: ${actionTaken}`;
      } else if (action === 'refer') {
        const authority = String(body.referredAuthority || body.actionTaken || '').trim();
        const description = String(body.resolutionDescription || note || '').trim();
        if (!authority || !description) {
          return sendJson(req, res, 400, {
            error: 'Target authority and referral explanation are required.',
          });
        }
        report.ownershipStatus = 'referred';
        report.status = 'referred_to_authority';
        report.referral = {
          authority,
          description,
          referredAt: now,
          referredByStaffId: staffSessionUser.staffId,
          referredByName: staffSessionUser.name,
        };
        auditAction = `referred_to_authority: ${prevStatus} -> referred_to_authority`;
        auditNote = `Referred to ${authority}: ${description}`;
        timelineExplanation = `Referred to ${authority} by ${staffSessionUser.name}: ${description}`;
      } else if (action === 'close') {
        if (!note) {
          return sendJson(req, res, 400, { error: 'A closing note is required.' });
        }
        report.ownershipStatus = 'closed';
        report.status = 'closed';
        auditAction = `case_closed: ${prevStatus} -> closed`;
        timelineExplanation = `Case closed by ${staffSessionUser.name}: ${note}`;
      } else if (action === 'transfer') {
        const targetStaffId = String(body.targetStaffId || '').trim().toUpperCase();
        const targetStaff = STAFF_ACCOUNTS.find((s) => s.staffId === targetStaffId);
        if (!targetStaff) {
          return sendJson(req, res, 400, { error: 'Invalid target staff member.' });
        }
        if (!reason) {
          return sendJson(req, res, 400, { error: 'A transfer reason is required.' });
        }
        report.handedOverFrom = staffSessionUser.role;
        report.assignedQueueRole = targetStaff.role;
        report.assignment = {
          reportId: report.id,
          assignedStaffId: targetStaff.staffId,
          assignedStaffName: targetStaff.name,
          assignedStaffRole: targetStaff.role,
          assignedAt: now,
          assigningStaffId: staffSessionUser.staffId,
          assigningStaffName: staffSessionUser.name,
          reason,
        };
        report.ownershipStatus = 'assigned';
        auditAction = `case_transferred -> ${targetStaff.name} (${targetStaff.staffId})`;
        auditNote = reason;
        timelineExplanation = `Transferred to ${targetStaff.name} by ${staffSessionUser.name}: ${reason}`;
      } else {
        return sendJson(req, res, 400, { error: 'Unsupported case action.' });
      }

      report.reviewedBy = staffSessionUser.name;
      report.reviewedAt = now;
      report.updatedAt = now;
      report.evidenceVerification.verificationHistory = [
        ...(report.evidenceVerification.verificationHistory || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: auditAction,
          note: auditNote || undefined,
          timestamp: now,
        },
      ];
      report.timeline = [
        ...(report.timeline || []),
        {
          status: report.status,
          timestamp: now,
          explanation: timelineExplanation,
        },
      ];
      const notifEvent =
        action === 'accept' || action === 'start_working'
          ? 'review_started'
          : action === 'request_info'
            ? 'info_required'
            : action === 'resolve'
              ? 'resolved'
              : action === 'close'
                ? 'closed'
                : action === 'refer'
                  ? 'referred'
                  : 'status_update';
      recordCitizenStatusNotification(db, report, staffSessionUser, notifEvent, auditNote);
      saveDb(db);
      return sendJson(req, res, 200, {
        ...sanitizeReportForStaffRole(report, staffSessionUser.role),
        ownershipStatus: deriveOwnershipStatus(report),
        assignment: report.assignment || null,
        escalation: report.escalation || null,
        resolution: report.resolution || null,
        referral: report.referral || null,
      });
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/reports/') &&
      pathname.endsWith('/priority-override')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(
        pathname.replace('/api/staff/reports/', '').replace('/priority-override', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const nextPriority = String(body.priority || '').trim().toLowerCase();
      const reason = String(body.reason || '').trim();
      if (!PRIORITY_LEVELS.includes(nextPriority)) {
        return sendJson(req, res, 400, { error: 'Invalid priority level.' });
      }
      if (!reason) {
        return sendJson(req, res, 400, { error: 'A reason is required when changing AI priority.' });
      }

      const now = new Date().toISOString();
      if (!report.aiPriority) {
        report.aiPriority = computeRulePriority(report, 1);
      }
      const previousPriority =
        report.staffPriorityOverride?.priority || report.aiPriority?.level || 'normal';
      report.staffPriority = nextPriority;
      report.staffPriorityOverrideReason = reason;
      report.reviewedBy = staffSessionUser.name;
      report.reviewedAt = now;
      report.staffPriorityOverride = {
        priority: nextPriority,
        reason,
        previousPriority,
        aiRecommendedPriority: report.aiPriority.level,
        actorId: staffSessionUser.id,
        actorName: staffSessionUser.name,
        actorRole: staffSessionUser.role,
        timestamp: now,
      };
      if (nextPriority === 'critical' && body.escalateToBoth === true) {
        report.escalatedToBoth = true;
      }
      if (!report.evidenceVerification) {
        report.evidenceVerification = { verificationHistory: [], staffDecision: null };
      }
      report.evidenceVerification.verificationHistory = [
        ...(report.evidenceVerification.verificationHistory || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: `priority_override: ${previousPriority} -> ${nextPriority}`,
          result: `AI recommended ${report.aiPriority.level}; Staff set ${nextPriority}`,
          note: reason,
          timestamp: now,
        },
      ];
      report.updatedAt = now;
      report.reviewedBy = staffSessionUser.name;
      recordNotification(db, {
        kind: 'status_update',
        channel: getReportSubmissionChannel(report),
        ownerId: report.ownerId || 'guest',
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Case Status Updated (${report.referenceId || report.id})`,
        titleOr: `ରିପୋର୍ଟ ସ୍ଥିତି ଅପଡେଟ୍ (${report.referenceId || report.id})`,
        messageEn: `Case status is now ${String(report.status || 'updated').toUpperCase()} (updated by ${staffSessionUser.name}).`,
        messageOr: `ରିପୋର୍ଟ ସ୍ଥିତି ${String(report.status || 'updated').toUpperCase()} କୁ ଅପଡେଟ୍ ହୋଇଛି।`,
        approvedBy: staffSessionUser.name,
        deliveryStatus: 'recorded_status_update',
      });
      report.reviewedAt = now;
      report.timeline = [
        ...(report.timeline || []),
        {
          status: report.status,
          timestamp: now,
          explanation: `Priority changed from ${previousPriority.toUpperCase()} to ${nextPriority.toUpperCase()} by ${staffSessionUser.name}: ${reason}`,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, sanitizeReportForStaffRole(report, staffSessionUser.role));
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/reports/') &&
      pathname.endsWith('/analyze-priority')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(
        pathname.replace('/api/staff/reports/', '').replace('/analyze-priority', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const clusters = computeIncidentClusters(allowedReports);
      const relatedCluster = clusters.find((cl) => cl.reportIds.includes(report.id)) || null;
      const aiResult = await assessReportPriorityWithGemini(
        report,
        relatedCluster ? relatedCluster.reportCount : 1
      );
      applyAiPriorityToReport(report, aiResult);
      report.aiAssistant = await analyzeReportWithAiAssistant(
        report,
        relatedCluster ? relatedCluster.reportCount : 1
      );
      if (aiResult.level === 'critical') {
        report.escalatedToBoth = true;
      }
      saveDb(db);
      const priorityInfo = getEffectivePriority(
        report,
        relatedCluster ? relatedCluster.reportCount : 1
      );
      return sendJson(req, res, 200, {
        ...sanitizeReportForStaffRole(report, staffSessionUser.role),
        submissionChannel: getReportSubmissionChannel(report),
        aiPriority: priorityInfo.aiPriority,
        aiAssistant: report.aiAssistant
          ? {
              ...report.aiAssistant,
              suggestedCategory: sanitizeSuggestedCategoryForChannel(
                report.aiAssistant.suggestedCategory,
                getReportSubmissionChannel(report),
                report
              ),
            }
          : null,
        effectivePriority: priorityInfo.effectivePriority,
        staffPriorityOverride: priorityInfo.staffPriorityOverride,
        relatedCluster,
      });
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/reports/') &&
      pathname.endsWith('/confirm-priority')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(
        pathname.replace('/api/staff/reports/', '').replace('/confirm-priority', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const now = new Date().toISOString();
      const { aiPriority, effectivePriority } = getEffectivePriority(report, 1);
      report.staffPriority = effectivePriority;
      report.reviewedBy = staffSessionUser.name;
      report.reviewedAt = now;
      if (!report.evidenceVerification) {
        report.evidenceVerification = { verificationHistory: [], staffDecision: null };
      }
      report.evidenceVerification.verificationHistory = [
        ...(report.evidenceVerification.verificationHistory || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: `priority_confirmed: ${effectivePriority}`,
          result: `${aiPriority.sourceLabel} confirmed by staff`,
          timestamp: now,
        },
      ];
      report.updatedAt = now;
      report.reviewedBy = staffSessionUser.name;
      recordNotification(db, {
        kind: 'status_update',
        channel: getReportSubmissionChannel(report),
        ownerId: report.ownerId || 'guest',
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Case Status Updated (${report.referenceId || report.id})`,
        titleOr: `ରିପୋର୍ଟ ସ୍ଥିତି ଅପଡେଟ୍ (${report.referenceId || report.id})`,
        messageEn: `Case status is now ${String(report.status || 'updated').toUpperCase()} (updated by ${staffSessionUser.name}).`,
        messageOr: `ରିପୋର୍ଟ ସ୍ଥିତି ${String(report.status || 'updated').toUpperCase()} କୁ ଅପଡେଟ୍ ହୋଇଛି।`,
        approvedBy: staffSessionUser.name,
        deliveryStatus: 'recorded_status_update',
      });
      report.reviewedAt = now;
      report.timeline = [
        ...(report.timeline || []),
        {
          status: report.status,
          timestamp: now,
          explanation: `Priority ${effectivePriority.toUpperCase()} confirmed by ${staffSessionUser.name}.`,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, sanitizeReportForStaffRole(report, staffSessionUser.role));
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/reports/') &&
      pathname.endsWith('/handover')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(
        pathname.replace('/api/staff/reports/', '').replace('/handover', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const targetRole = String(body.targetRole || '').trim();
      const reason = String(body.reason || '').trim();
      const escalateToBoth = Boolean(body.escalateToBoth);
      if (!['Operations Officer', 'Administrator'].includes(targetRole)) {
        return sendJson(req, res, 400, { error: 'Invalid target staff role.' });
      }
      if (!reason) {
        return sendJson(req, res, 400, { error: 'A handover reason is required.' });
      }

      const now = new Date().toISOString();
      report.handedOverFrom = staffSessionUser.role;
      report.assignedQueueRole = targetRole;
      if (escalateToBoth) {
        report.escalatedToBoth = true;
      }
      if (!report.evidenceVerification) {
        report.evidenceVerification = { verificationHistory: [], staffDecision: null };
      }
      report.evidenceVerification.verificationHistory = [
        ...(report.evidenceVerification.verificationHistory || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: escalateToBoth
            ? `escalated_and_handed_over -> ${targetRole}`
            : `case_handover -> ${targetRole}`,
          note: reason,
          timestamp: now,
        },
      ];
      report.updatedAt = now;
      report.reviewedBy = staffSessionUser.name;
      recordNotification(db, {
        kind: 'status_update',
        channel: getReportSubmissionChannel(report),
        ownerId: report.ownerId || 'guest',
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Case Status Updated (${report.referenceId || report.id})`,
        titleOr: `ରିପୋର୍ଟ ସ୍ଥିତି ଅପଡେଟ୍ (${report.referenceId || report.id})`,
        messageEn: `Case status is now ${String(report.status || 'updated').toUpperCase()} (updated by ${staffSessionUser.name}).`,
        messageOr: `ରିପୋର୍ଟ ସ୍ଥିତି ${String(report.status || 'updated').toUpperCase()} କୁ ଅପଡେଟ୍ ହୋଇଛି।`,
        approvedBy: staffSessionUser.name,
        deliveryStatus: 'recorded_status_update',
      });
      report.reviewedAt = now;
      report.timeline = [
        ...(report.timeline || []),
        {
          status: report.status,
          timestamp: now,
          explanation: `Case handed over to ${targetRole === 'Operations Officer' ? 'Guest Report Officer' : 'Citizen Personal Case Officer'} by ${staffSessionUser.name}: ${reason}`,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, sanitizeReportForStaffRole(report, staffSessionUser.role));
    }

    if (
      req.method === 'POST' &&
      pathname.startsWith('/api/staff/reports/') &&
      pathname.endsWith('/workflow-update')
    ) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(
        pathname.replace('/api/staff/reports/', '').replace('/workflow-update', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }

      const body = await readJsonBody(req);
      const note = String(body.note || '').trim();
      if (!note) {
        return sendJson(req, res, 400, { error: 'A staff note is required.' });
      }

      const workflowType = String(body.workflowType || 'status_update').trim();

      const allowedStatuses = [
        'submitted',
        'received',
        'under_review',
        'info_required',
        'field_verification_required',
        'verified',
        'in_progress',
        'action_taken',
        'resolved',
        'referred_to_authority',
        'closed',
        'rejected',
      ];
      const requestedStatus = String(body.status || report.status || 'under_review').trim();
      if (!allowedStatuses.includes(requestedStatus)) {
        return sendJson(req, res, 400, { error: 'Invalid status value.' });
      }

      const now = new Date().toISOString();
      const previousStatus = report.status;
      report.status = requestedStatus;

      if (!report.evidenceVerification) {
        report.evidenceVerification = {
          verificationHistory: [],
          staffDecision: null,
        };
      }

      const updateRecord = {
        workflowType,
        outcome: body.outcome ? String(body.outcome).trim() : undefined,
        damageCategory: body.damageCategory ? String(body.damageCategory).trim() : undefined,
        observedCondition: body.observedCondition ? String(body.observedCondition).trim() : undefined,
        fieldVerificationNeeded:
          typeof body.fieldVerificationNeeded === 'boolean'
            ? body.fieldVerificationNeeded
            : undefined,
        visitDateTime: body.visitDateTime ? String(body.visitDateTime).trim() : undefined,
        followUpRecommendation: body.followUpRecommendation
          ? String(body.followUpRecommendation).trim()
          : undefined,
        note,
        previousStatus,
        newStatus: requestedStatus,
        reviewerId: staffSessionUser.id,
        reviewerName: staffSessionUser.name,
        reviewerRole: staffSessionUser.role,
        timestamp: now,
      };

      report.evidenceVerification.workflowUpdate = updateRecord;
      if (workflowType === 'damage_assessment') {
        report.evidenceVerification.damageAssessment = updateRecord;
      }
      report.evidenceVerification.verificationHistory = [
        ...(report.evidenceVerification.verificationHistory || []),
        {
          actor: `${staffSessionUser.name} (${staffSessionUser.role})`,
          action: `${workflowType}: ${previousStatus} -> ${requestedStatus}`,
          result: updateRecord.outcome || updateRecord.observedCondition,
          note,
          timestamp: now,
        },
      ];

      report.updatedAt = now;
      report.reviewedBy = staffSessionUser.name;
      recordNotification(db, {
        kind: 'status_update',
        channel: getReportSubmissionChannel(report),
        ownerId: report.ownerId || 'guest',
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Case Status Updated (${report.referenceId || report.id})`,
        titleOr: `ରିପୋର୍ଟ ସ୍ଥିତି ଅପଡେଟ୍ (${report.referenceId || report.id})`,
        messageEn: `Case status is now ${String(report.status || 'updated').toUpperCase()} (updated by ${staffSessionUser.name}).`,
        messageOr: `ରିପୋର୍ଟ ସ୍ଥିତି ${String(report.status || 'updated').toUpperCase()} କୁ ଅପଡେଟ୍ ହୋଇଛି।`,
        approvedBy: staffSessionUser.name,
        deliveryStatus: 'recorded_status_update',
      });
      report.reviewedAt = now;
      report.timeline = [
        ...(report.timeline || []),
        {
          status: requestedStatus,
          timestamp: now,
          explanation: `${workflowType.replace(/_/g, ' ')} update by ${staffSessionUser.name}: ${note}`,
        },
      ];

      saveDb(db);
      return sendJson(req, res, 200, sanitizeReportForStaffRole(report, staffSessionUser.role));
    }

    if (req.method === 'GET' && pathname.startsWith('/api/staff/reports/')) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(pathname.replace('/api/staff/reports/', ''));
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const allowedReports = (db.reports || []).filter((r) =>
        isReportAllowedForStaffRole(r, staffSessionUser.role)
      );
      const clusters = computeIncidentClusters(allowedReports);
      const relatedCluster = clusters.find((cl) => cl.reportIds.includes(report.id)) || null;
      const priorityInfo = getEffectivePriority(
        report,
        relatedCluster ? relatedCluster.reportCount : 1
      );
      if (!report.aiAssistant || !report.aiAssistant.evidenceVerificationSummary) {
        report.aiAssistant = await analyzeReportWithAiAssistant(
          report,
          relatedCluster ? relatedCluster.reportCount : 1
        );
        saveDb(db);
      }
      const sanitized = sanitizeReportForStaffRole(report, staffSessionUser.role);
      return sendJson(req, res, 200, {
        ...sanitized,
        emergencyType: resolveEmergencyType(report),
        submissionChannel: getReportSubmissionChannel(report),
        legacyMisclassified: isLegacyMisclassifiedPersonalReport(report),
        personalLossDetails:
          staffSessionUser.role === 'Administrator' ? report.personalLossDetails || null : null,
        ownershipStatus: deriveOwnershipStatus(report),
        assignment: report.assignment || null,
        escalation: report.escalation || null,
        resolution: report.resolution || null,
        referral: report.referral || null,
        guestContactAvailable: hasGuestContact(report),
        nextRequiredAction: deriveNextRequiredAction(report, deriveOwnershipStatus(report)),
        aiPriority: priorityInfo.aiPriority,
        aiAssistant: report.aiAssistant
          ? {
              ...report.aiAssistant,
              suggestedCategory: sanitizeSuggestedCategoryForChannel(
                report.aiAssistant.suggestedCategory,
                getReportSubmissionChannel(report),
                report
              ),
            }
          : null,
        effectivePriority: priorityInfo.effectivePriority,
        staffPriorityOverride: priorityInfo.staffPriorityOverride,
        relatedCluster,
      });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/staff/evidence-image/')) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const rest = pathname.replace('/api/staff/evidence-image/', '');
      const [reportIdRaw, fileNameRaw] = rest.split('/');
      const reportId = decodeURIComponent(reportIdRaw || '');
      const fileName = path.basename(decodeURIComponent(fileNameRaw || ''));
      const report = (db.reports || []).find((r) => r.id === reportId || r.referenceId === reportId);
      if (!report) return sendJson(req, res, 404, { error: 'Report not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const ev = (report.evidence || []).find((e) => e.fileName === fileName);
      if (!ev) return sendJson(req, res, 404, { error: 'Evidence file not found' });

      const baseDir =
        ev.storageDir === 'damage'
          ? DAMAGE_UPLOADS_DIR
          : ev.storageDir === 'missing-persons'
            ? MISSING_UPLOADS_DIR
            : EMERGENCY_UPLOADS_DIR;
      const fullPath = path.join(baseDir, fileName);
      if (!fs.existsSync(fullPath)) return sendJson(req, res, 404, { error: 'File missing on disk' });
      res.writeHead(200, {
        'Content-Type': ev.mimeType || 'image/jpeg',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300',
      });
      return fs.createReadStream(fullPath).pipe(res);
    }

    if (req.method === 'POST' && pathname.startsWith('/api/staff/reports/') && pathname.endsWith('/decision')) {
      if (!staffSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(
        pathname.replace('/api/staff/reports/', '').replace('/decision', '')
      );
      const report = (db.reports || []).find((r) => r.id === id || r.referenceId === id);
      if (!report) return sendJson(req, res, 404, { error: 'Not found' });
      if (!isReportAllowedForStaffRole(report, staffSessionUser.role)) {
        return sendJson(req, res, 403, { error: 'Forbidden for current staff role' });
      }
      const body = await readJsonBody(req);
      const allowedDecisions = [
        'mark_reviewed',
        'evidence_consistent',
        'request_more_info',
        'flag_further_review',
      ];
      if (!allowedDecisions.includes(body.decision)) {
        return sendJson(req, res, 400, { error: 'Invalid decision' });
      }

      const now = new Date().toISOString();
      const decisionRecord = {
        decision: body.decision,
        note: String(body.note || '').trim() || undefined,
        reviewerId: staffSessionUser.id,
        reviewerName: staffSessionUser.name || 'Staff Reviewer',
        timestamp: now,
      };

      if (!report.evidenceVerification) {
        report.evidenceVerification = {
          verificationHistory: [],
          staffDecision: null,
        };
      }
      report.evidenceVerification.staffDecision = decisionRecord;
      report.evidenceVerification.verificationHistory = [
        ...(report.evidenceVerification.verificationHistory || []),
        {
          actor: staffSessionUser.name || staffSessionUser.id,
          action: body.decision,
          note: decisionRecord.note,
          timestamp: now,
        },
      ];

      if (body.decision === 'request_more_info') {
        report.status = 'info_required';
      } else if (body.decision === 'evidence_consistent' || body.decision === 'mark_reviewed') {
        if (report.status === 'received' || report.status === 'submitted') {
          report.status = 'under_review';
        }
      }
      report.updatedAt = now;
      report.reviewedBy = staffSessionUser.name;
      recordNotification(db, {
        kind: 'status_update',
        channel: getReportSubmissionChannel(report),
        ownerId: report.ownerId || 'guest',
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Case Status Updated (${report.referenceId || report.id})`,
        titleOr: `ରିପୋର୍ଟ ସ୍ଥିତି ଅପଡେଟ୍ (${report.referenceId || report.id})`,
        messageEn: `Case status is now ${String(report.status || 'updated').toUpperCase()} (updated by ${staffSessionUser.name}).`,
        messageOr: `ରିପୋର୍ଟ ସ୍ଥିତି ${String(report.status || 'updated').toUpperCase()} କୁ ଅପଡେଟ୍ ହୋଇଛି।`,
        approvedBy: staffSessionUser.name,
        deliveryStatus: 'recorded_status_update',
      });
      report.reviewedAt = now;
      report.timeline = [
        ...(report.timeline || []),
        {
          status: report.status,
          timestamp: now,
          explanation: `Staff decision (${body.decision.replace(/_/g, ' ')}) by ${decisionRecord.reviewerName}${decisionRecord.note ? `: ${decisionRecord.note}` : ''}.`,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, sanitizeReportForStaffRole(report, staffSessionUser.role));
    }

    // Verified Assistance Contacts Directory (Guest Mode, no form)
    if (req.method === 'GET' && pathname === '/api/citizen/assistance-contacts') {
      if (process.env.ASSISTANCE_CONTACTS_JSON) {
        try {
          return sendJson(req, res, 200, JSON.parse(process.env.ASSISTANCE_CONTACTS_JSON));
        } catch {
          return sendJson(req, res, 200, []);
        }
      }
      return sendJson(req, res, 200, db.assistanceContacts || []);
    }

    // AI Sahayata Chat
    if (req.method === 'POST' && pathname === '/api/citizen/ai-sahayata') {
      const body = await readJsonBody(req);
      const message = String(body.message || '').trim();
      const language = body.language === 'or' ? 'or' : 'en';
      const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
      const voiceAssistMode = Boolean(body.voiceAssistMode);

      if (!message) {
        return sendJson(req, res, 400, { code: 'invalid_request', error: 'Message is required' });
      }
      if (message.length > 2000) {
        return sendJson(req, res, 400, { code: 'message_too_long', error: 'Message is too long' });
      }
      if (!process.env.GEMINI_API_KEY?.trim() && !process.env.GROQ_API_KEY?.trim()) {
        return sendJson(req, res, 503, { code: 'not_configured', error: 'AI Sahayata is not configured' });
      }

      const forwardedFor = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      const clientKey = forwardedFor || req.socket.remoteAddress || 'unknown';
      if (!checkRateLimit(`ai-chat:${clientKey}`, 20, 60 * 1000)) {
        return sendJson(req, res, 429, { code: 'rate_limited', error: 'Too many chat requests' });
      }

      try {
        const aiResp = await generateAiSahayataReply({
          message,
          language,
          history,
          shelters: db.shelters,
          alerts: db.alerts,
          voiceAssistMode,
        });
        if (!aiResp.ok) {
        return sendJson(req, res, aiResp.statusCode || 502, {
          error: aiResp.error || 'AI service unavailable',
          code: aiResp.code || 'ai_unavailable',
        });
      }
      return sendJson(req, res, 200, {
        reply: aiResp.reply,
        modelName: aiResp.model,
        sourceName: aiResp.sourceName,
        sourceUpdatedAt: aiResp.sourceUpdatedAt,
      });
      } catch (error) {
        const code = error instanceof GeminiChatError ? error.code : 'upstream_error';
        const statusCode =
          code === 'quota_exceeded' || code === 'rate_limited' ? 429 :
          code === 'timeout' ? 504 :
          code === 'not_configured' || code === 'invalid_api_key' || code === 'model_unavailable' ? 503 :
          502;
        const publicErrors = {
          not_configured: 'AI Sahayata is not configured',
          invalid_api_key: 'Gemini authentication failed',
          quota_exceeded: 'Gemini usage limit reached',
          model_unavailable: 'The configured Gemini model is unavailable to this API key',
          timeout: 'Gemini did not respond before the timeout',
          network_error: 'Could not connect to Gemini',
          empty_response: 'Gemini returned no text',
          upstream_error: 'Gemini request failed',
        };
        return sendJson(req, res, statusCode, {
          code,
          error: publicErrors[code] || publicErrors.upstream_error,
        });
      }
    }

    // Assistance Requests
    if (req.method === 'POST' && pathname === '/api/citizen/assistance-requests') {
      const body = await readJsonBody(req);
      const now = new Date().toISOString();
      const referenceId = makeRef('AST');
      const clientRequestId = String(body.clientRequestId || '').trim();
      const ownerId = sessionUser?.id || 'guest';
      const report = {
        id: makeUniqueId('rep'),
        ownerId,
        assignedQueueRole: ownerId === 'guest' ? 'Operations Officer' : 'Administrator',
        clientRequestId: clientRequestId || undefined,
        referenceId,
        category: 'assistance',
        title: `Assistance Request (${(body.categories || []).join(', ') || 'General'})`,
        description: body.description || 'Citizen assistance request',
        submittedAt: now,
        updatedAt: now,
        status: 'received',
        locationLabel: body.location?.locality || 'Odisha',
        latitude: body.location?.latitude,
        longitude: body.location?.longitude,
        assignedDepartment: 'District Emergency Operations Centre (DEOC)',
        departmentCode: 'DEPT-DEOC',
        timeline: [
          {
            status: 'received',
            timestamp: now,
            explanation: 'Assistance request logged with District Emergency Operations Centre (DEOC).',
          },
        ],
      };
      applyAiPriorityToReport(report, await assessReportPriorityWithGemini(report, 1));
      report.aiAssistant = await analyzeReportWithAiAssistant(report, 1);
      if (report.aiPriority?.level === 'critical') {
        report.escalatedToBoth = true;
      }
      recordNotification(db, {
        kind: 'submission_ack',
        channel: ownerId === 'guest' ? 'guest' : 'personal',
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Assistance Request Received (${report.referenceId})`,
        titleOr: `ସହାୟତା ଅନୁରୋଧ ମିଳିଛି (${report.referenceId})`,
        messageEn: `Assistance request queued for officer review.`,
        messageOr: `ସହାୟତା ଅନୁରୋଧ ଅଧିକାରୀଙ୍କ ସମୀକ୍ଷା ପାଇଁ ପଠାଯାଇଛି।`,
        deliveryStatus: 'recorded_acknowledgement',
      });
      db.reports.unshift(report);
      syncAndPersistClusters(db);
      saveDb(db);
      return sendJson(req, res, 201, { referenceId, submittedAt: now, status: 'received' });
    }

    // Missing Person Reporting (Auth required)
    if (req.method === 'POST' && pathname === '/api/citizen/missing-persons') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const buf = await readBodyBuffer(req);
      const { fields, files } = parseMultipart(buf, req.headers['content-type']);

      const clientRequestId = String(fields.clientRequestId || '').trim();
      if (clientRequestId) {
        const existing = db.reports.find(
          (r) =>
            r.category === 'missing_person' &&
            r.ownerId === sessionUser.id &&
            r.clientRequestId === clientRequestId
        );
        if (existing) {
          return sendJson(req, res, 200, {
            referenceId: existing.referenceId,
            submittedAt: existing.submittedAt,
            status: existing.status,
            deduplicated: true,
          });
        }
      }

      const fullName = String(fields.fullName || '').trim();
      const reporterName = String(fields.reporterName || '').trim();
      const reporterContact = String(fields.reporterContact || '').trim();
      if (!fullName || !reporterName || !reporterContact) {
        return sendJson(req, res, 400, {
          error: 'Missing person full name, reporter name, and contact number are required.',
        });
      }

      let lastKnownLocation = null;
      try {
        if (fields.lastKnownLocation) {
          lastKnownLocation = JSON.parse(fields.lastKnownLocation);
        }
      } catch {
        // Ignore malformed JSON
      }

      const now = new Date().toISOString();
      const referenceId = makeRef('MP');
      const evidence = [];

      if (files && files.length > 0) {
        const photo = files[0];
        if (photo.buffer.length > 5 * 1024 * 1024) {
          return sendJson(req, res, 400, { error: 'Photo exceeds 5 MB limit.' });
        }
        const ext = detectSafeImageExt(photo.buffer);
        if (!ext) {
          return sendJson(req, res, 400, { error: 'Unsupported or invalid image file.' });
        }
        fs.mkdirSync(MISSING_UPLOADS_DIR, { recursive: true });
        const safeName = `${referenceId}-photo-1.${ext}`;
        fs.writeFileSync(path.join(MISSING_UPLOADS_DIR, safeName), photo.buffer);
        evidence.push({
          fileName: safeName,
          mimeType: photo.mimeType,
          sizeBytes: photo.buffer.length,
          uploadedAt: now,
          storageDir: 'missing-persons',
        });
      }

      const locationLabel =
        lastKnownLocation?.locality || fields.lastKnownLocality || fields.shelterLocation || 'Odisha';

      const report = {
        id: makeUniqueId('rep'),
        ownerId: sessionUser.id,
        assignedQueueRole: 'Administrator',
        clientRequestId: clientRequestId || undefined,
        referenceId,
        category: 'missing_person',
        fullName,
        title: `Missing Person — ${fullName}`,
        description: fields.identifyingDescription || fields.circumstances || 'Missing person report',
        submittedAt: now,
        updatedAt: now,
        status: 'under_review',
        locationLabel,
        latitude: typeof lastKnownLocation?.latitude === 'number' ? lastKnownLocation.latitude : undefined,
        longitude: typeof lastKnownLocation?.longitude === 'number' ? lastKnownLocation.longitude : undefined,
        assignedDepartment: 'District Police & Family Reconnection Cell',
        departmentCode: 'DEPT-POLICE-RECONNECT',
        evidence,
        missingPersonDetails: {
          fullName,
          approximateAge: fields.approximateAge || undefined,
          ageUnknown: fields.ageUnknown === 'true',
          gender: fields.gender || undefined,
          identifyingDescription: fields.identifyingDescription || undefined,
          lastKnownDateTime: fields.lastKnownDateTime || undefined,
          circumstances: fields.circumstances || undefined,
          shelterLocation: fields.shelterLocation || undefined,
          reporterName,
          reporterContact,
          relationship: fields.relationship || undefined,
        },
        timeline: [
          {
            status: 'under_review',
            timestamp: now,
            explanation: 'Private missing-person report securely routed to Family Reconnection Cell.',
          },
        ],
      };
      applyAiPriorityToReport(report, await assessReportPriorityWithGemini(report, 1));
      report.aiAssistant = await analyzeReportWithAiAssistant(report, 1);
      if (report.aiPriority?.level === 'critical') {
        report.escalatedToBoth = true;
      }
      recordNotification(db, {
        kind: 'submission_ack',
        channel: 'personal',
        ownerId: report.ownerId,
        reportId: report.id,
        referenceId: report.referenceId,
        area: report.locationLabel || 'Odisha',
        titleEn: `Missing Person Case Received (${report.referenceId})`,
        titleOr: `ନିଖୋଜ ବ୍ୟକ୍ତି ରିପୋର୍ଟ ମିଳିଛି (${report.referenceId})`,
        messageEn: `Private missing-person case queued for Personal Citizen Case Officer review.`,
        messageOr: `ନିଖୋଜ ବ୍ୟକ୍ତି ରିପୋର୍ଟ ଅଧିକାରୀଙ୍କ ସମୀକ୍ଷା ପାଇଁ ପଠାଯାଇଛି।`,
        deliveryStatus: 'recorded_acknowledgement',
      });
      db.reports.unshift(report);
      syncAndPersistClusters(db);
      saveDb(db);
      return sendJson(req, res, 201, { referenceId, submittedAt: now, status: 'under_review' });
    }

    // Citizen In-App Notifications (Strictly scoped: guest public + own private)
    if (req.method === 'GET' && pathname === '/api/citizen/notifications') {
      const list = (db.notifications || [])
        .filter((n) => {
          if (n.channel === 'guest') return true;
          if (sessionUser && n.ownerId && n.ownerId === sessionUser.id) return true;
          return false;
        })
        .slice(0, 60)
        .map((n) => ({
          id: n.id,
          kind: n.kind,
          channel: n.channel,
          reportId: n.reportId,
          referenceId: n.referenceId,
          status: n.status || null,
          area: n.area || 'Odisha',
          titleEn: n.titleEn,
          titleOr: n.titleOr,
          messageEn: n.messageEn,
          messageOr: n.messageOr,
          updatedBy: n.approvedBy || null,
          deliveryStatus: n.deliveryStatus || 'in_app_recorded',
          createdAt: n.createdAt,
        }));
      return sendJson(req, res, 200, list);
    }

    // My Reports (Strictly scoped by sessionUser.id)
    const serializeCitizenReport = (r) => {
      const mappedEvidence = Array.isArray(r.evidence)
        ? r.evidence.map((ev) => ({
            ...ev,
            url: ev.url || `/api/citizen/evidence-image/${encodeURIComponent(r.id)}/${encodeURIComponent(ev.fileName)}`,
          }))
        : [];
      const timelineArr = Array.isArray(r.timeline) ? r.timeline : [];
      const latestTimeline = timelineArr.length > 0 ? timelineArr[timelineArr.length - 1] : null;
      const staffReviewNote =
        r.resolution?.resolutionDescription ||
        r.referral?.description ||
        r.evidenceVerification?.staffDecision?.note ||
        undefined;
      return {
        ...r,
        evidence: mappedEvidence,
        thumbnailUrl: r.thumbnailUrl || mappedEvidence[0]?.url || undefined,
        assignedDepartment: r.assignedDepartment || undefined,
        assignedQueueRole: r.assignedQueueRole || r.assignment?.assignedStaffRole || undefined,
        latestUpdate: latestTimeline?.explanation || undefined,
        staffReviewNote,
      };
    };

    if (req.method === 'GET' && pathname.startsWith('/api/citizen/evidence-image/')) {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const rest = pathname.replace('/api/citizen/evidence-image/', '');
      const [reportIdRaw, fileNameRaw] = rest.split('/');
      const reportId = decodeURIComponent(reportIdRaw || '');
      const fileName = path.basename(decodeURIComponent(fileNameRaw || ''));
      const report = (db.reports || []).find((r) => r.id === reportId || r.referenceId === reportId);
      if (!report) return sendJson(req, res, 404, { error: 'Report not found' });
      if (report.ownerId !== sessionUser.id) {
        return sendJson(req, res, 403, { error: 'Forbidden' });
      }
      const ev = (report.evidence || []).find((e) => e.fileName === fileName);
      if (!ev) return sendJson(req, res, 404, { error: 'Evidence file not found' });
      const baseDir =
        ev.storageDir === 'damage'
          ? DAMAGE_UPLOADS_DIR
          : ev.storageDir === 'missing-persons'
            ? MISSING_UPLOADS_DIR
            : EMERGENCY_UPLOADS_DIR;
      const fullPath = path.join(baseDir, fileName);
      if (!fs.existsSync(fullPath)) return sendJson(req, res, 404, { error: 'File missing on disk' });
      res.writeHead(200, {
        'Content-Type': ev.mimeType || 'image/jpeg',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=300',
      });
      return fs.createReadStream(fullPath).pipe(res);
    }

    if (req.method === 'GET' && (pathname === '/api/citizen/reports' || pathname === '/api/citizen/my-reports')) {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const mine = db.reports.filter((r) => r.ownerId === sessionUser.id).map(serializeCitizenReport);
      return sendJson(req, res, 200, mine);
    }

    if (req.method === 'GET' && pathname === '/api/citizen/missing-persons/my') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      return sendJson(
        req,
        res,
        200,
        db.reports
          .filter((r) => r.ownerId === sessionUser.id && r.category === 'missing_person')
          .map(serializeCitizenReport)
      );
    }

    const reportDetailMatch = pathname.match(/^\/api\/citizen\/reports\/([^/]+)$/);
    if (req.method === 'GET' && reportDetailMatch) {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(reportDetailMatch[1]);
      const found = db.reports.find((r) => r.id === id || r.referenceId === id);
      if (!found) return sendJson(req, res, 404, { error: 'Not found' });
      if (found.ownerId !== sessionUser.id) return sendJson(req, res, 403, { error: 'Forbidden' });
      return sendJson(req, res, 200, serializeCitizenReport(found));
    }

    const addInfoMatch = pathname.match(/^\/api\/citizen\/reports\/([^/]+)\/additional-info$/);
    if (req.method === 'POST' && addInfoMatch) {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(addInfoMatch[1]);
      const found = db.reports.find((r) => r.id === id || r.referenceId === id);
      if (!found) return sendJson(req, res, 404, { error: 'Not found' });
      if (found.ownerId !== sessionUser.id) return sendJson(req, res, 403, { error: 'Forbidden' });
      if (found.locked) return sendJson(req, res, 423, { error: 'Locked' });

      const buf = await readBodyBuffer(req);
      const { fields } = parseMultipart(buf, req.headers['content-type']);
      const now = new Date().toISOString();
      found.timeline = found.timeline || [];
      found.timeline.push({
        status: 'under_review',
        timestamp: now,
        explanation: `Citizen added info: ${fields.details || 'Additional details submitted'}`,
      });
      found.status = 'under_review';
      found.updatedAt = now;
      saveDb(db);
      return sendJson(req, res, 200, { ok: true });
    }

    // Citizen Profile
    if (req.method === 'GET' && pathname === '/api/citizen/locations/odisha') {
      return sendJson(req, res, 200, PROTOTYPE_ODISHA_LOCATIONS);
    }

    if (req.method === 'GET' && pathname === '/api/citizen/reverse-geocode') {
      const lat = Number(url.searchParams.get('lat'));
      const lon = Number(url.searchParams.get('lon'));
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        return sendJson(req, res, 400, { error: 'Invalid coordinates' });
      }
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 7000);
        const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=16&addressdetails=1`;
        const nomRes = await fetch(nomUrl, {
          headers: { 'User-Agent': 'AapadaSathi/1.0 (Odisha Disaster Connect)', Accept: 'application/json' },
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (nomRes.ok) {
          const data = await nomRes.json();
          const addr = data?.address || {};
          const village = addr.village || addr.hamlet || addr.suburb || addr.neighbourhood || addr.locality || '';
          const gpOrTown = addr.town || addr.city_district || addr.municipality || '';
          const block = addr.county || addr.subdistrict || addr.state_district || '';
          const district = addr.state_district || addr.city || addr.district || '';
          const state = addr.state || 'Odisha';
          const parts = [...new Set([village, gpOrTown, block, district, state].map((s) => String(s || '').trim()).filter(Boolean))];
          const placeName = parts.length > 0 ? parts.join(', ') : String(data?.display_name || 'Odisha');
          return sendJson(req, res, 200, {
            ok: true,
            placeName,
            village: village || undefined,
            gp: gpOrTown || undefined,
            block: block || undefined,
            district: district || undefined,
            state,
          });
        }
      } catch {
        // Fall through to safe fallback
      }
      return sendJson(req, res, 200, { ok: false, placeName: 'Odisha (Detected Area)', state: 'Odisha' });
    }

    if (req.method === 'GET' && pathname === '/api/citizen/profile') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const user = db.users.find((u) => u.id === sessionUser.id);
      if (!user) return sendJson(req, res, 404, { error: 'Not found' });
      return sendJson(req, res, 200, {
        fullName: user.name,
        phone: user.phone,
        email: user.email || '',
        district: user.district || '',
        block: user.block || '',
        gramPanchayat: user.gramPanchayat || '',
        village: user.village || '',
        preferredLanguage: user.preferredLanguage || 'en',
        verified: Boolean(user.verified),
        aadhaarVerified: Boolean(user.aadhaarVerified),
        aadhaarVerificationMode: user.aadhaarVerificationMode,
        aadhaarLast4: user.aadhaarLast4,
        aadhaarVerifiedAt: user.aadhaarVerifiedAt,
        createdAt: user.createdAt,
      });
    }

    if (req.method === 'PUT' && pathname === '/api/citizen/profile') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      const user = db.users.find((u) => u.id === sessionUser.id);
      if (!user) return sendJson(req, res, 404, { error: 'Not found' });
      if (!body.fullName || !String(body.fullName).trim()) {
        return sendJson(req, res, 400, { error: 'Full name is required' });
      }
      user.name = String(body.fullName).trim();
      user.email = body.email !== undefined ? String(body.email).trim() : user.email;
      user.district = body.district !== undefined ? String(body.district).trim() : user.district;
      user.block = body.block !== undefined ? String(body.block).trim() : user.block;
      user.gramPanchayat =
        body.gramPanchayat !== undefined ? String(body.gramPanchayat).trim() : user.gramPanchayat;
      user.village = body.village !== undefined ? String(body.village).trim() : user.village;
      user.preferredLanguage = body.preferredLanguage || user.preferredLanguage;
      saveDb(db);
      return sendJson(req, res, 200, { ok: true });
    }

    // Mock Aadhaar Verification (Hackathon Prototype: hashed test OTP, never stores full Aadhaar or plaintext OTP)
    if (req.method === 'POST' && pathname === '/api/citizen/aadhaar/mock-request-otp') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      if (!checkRateLimit(`req:${sessionUser.id}`, 5, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'Too many OTP requests. Please wait.' });
      }
      const body = await readJsonBody(req);
      const last4 = String(body.last4 || '').trim();
      if (!/^\d{4}$/.test(last4)) {
        return sendJson(req, res, 400, { error: 'Valid last 4 digits required' });
      }
      const testOtp = '123456';
      const otpHash = crypto.createHmac('sha256', SESSION_SECRET).update(testOtp).digest('hex');
      mockAadhaarOtpStore.set(sessionUser.id, {
        last4,
        otpHash,
        attempts: 0,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      return sendJson(req, res, 200, {
        ok: true,
        mode: 'MOCK_PROTOTYPE',
        maskedAadhaar: `XXXX-XXXX-${last4}`,
        testOtpHint: testOtp,
      });
    }

    if (req.method === 'POST' && pathname === '/api/citizen/aadhaar/mock-verify-otp') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      if (!checkRateLimit(`ver:${sessionUser.id}`, 8, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'Too many verification attempts.' });
      }
      const record = mockAadhaarOtpStore.get(sessionUser.id);
      if (!record || Date.now() > record.expiresAt) {
        return sendJson(req, res, 400, { error: 'OTP expired or not requested' });
      }
      if (record.attempts >= 5) {
        mockAadhaarOtpStore.delete(sessionUser.id);
        return sendJson(req, res, 429, { error: 'Maximum OTP attempts exceeded' });
      }
      const body = await readJsonBody(req);
      const otp = String(body.otp || '').trim();
      if (!/^\d{6}$/.test(otp)) {
        record.attempts += 1;
        return sendJson(req, res, 400, { error: 'Invalid 6-digit OTP' });
      }
      const inputHash = crypto.createHmac('sha256', SESSION_SECRET).update(otp).digest('hex');
      if (inputHash !== record.otpHash) {
        record.attempts += 1;
        return sendJson(req, res, 400, { error: 'Incorrect test OTP' });
      }
      mockAadhaarOtpStore.delete(sessionUser.id);
      const user = db.users.find((u) => u.id === sessionUser.id);
      if (!user) return sendJson(req, res, 404, { error: 'Not found' });
      const verifiedAt = new Date().toISOString();
      user.aadhaarVerified = true;
      user.aadhaarVerificationMode = 'MOCK_PROTOTYPE';
      user.aadhaarLast4 = record.last4;
      user.aadhaarVerifiedAt = verifiedAt;
      saveDb(db);
      return sendJson(req, res, 200, {
        ok: true,
        aadhaarVerified: true,
        aadhaarLast4: record.last4,
        aadhaarVerifiedAt: verifiedAt,
      });
    }

    // Volunteer endpoints
    if (req.method === 'GET' && pathname === '/api/citizen/volunteer/opportunities') {
      return sendJson(req, res, 200, db.volunteerOpportunities);
    }
    if (req.method === 'GET' && pathname === '/api/citizen/volunteer/profile') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      return sendJson(req, res, 200, db.volunteerProfiles[sessionUser.id] || null);
    }
    if (req.method === 'POST' && pathname === '/api/citizen/volunteer/register') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      db.volunteerProfiles[sessionUser.id] = {
        ...body,
        userId: sessionUser.id,
        status: 'registered',
        registeredAt: new Date().toISOString(),
      };
      saveDb(db);
      return sendJson(req, res, 201, { ok: true });
    }
    if (req.method === 'GET' && pathname === '/api/citizen/volunteer/interests/my') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      return sendJson(
        req,
        res,
        200,
        db.volunteerInterests.filter((i) => i.userId === sessionUser.id)
      );
    }
    const volIntMatch = pathname.match(/^\/api\/citizen\/volunteer\/opportunities\/([^/]+)\/interest$/);
    if (req.method === 'POST' && volIntMatch) {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const item = {
        id: `int-${Date.now()}`,
        userId: sessionUser.id,
        opportunityId: decodeURIComponent(volIntMatch[1]),
        status: 'submitted',
        submittedAt: new Date().toISOString(),
      };
      db.volunteerInterests.push(item);
      saveDb(db);
      return sendJson(req, res, 201, item);
    }
    const volDelMatch = pathname.match(/^\/api\/citizen\/volunteer\/interests\/([^/]+)$/);
    if (req.method === 'DELETE' && volDelMatch) {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(volDelMatch[1]);
      db.volunteerInterests = db.volunteerInterests.filter(
        (i) => !(i.id === id && i.userId === sessionUser.id)
      );
      saveDb(db);
      return sendJson(req, res, 200, { ok: true });
    }

    // Relief endpoints
    if (req.method === 'GET' && pathname === '/api/citizen/relief/programs') {
      return sendJson(req, res, 200, db.reliefPrograms);
    }
    if (req.method === 'GET' && pathname === '/api/citizen/relief/applications/my') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      return sendJson(
        req,
        res,
        200,
        db.reliefApplications.filter((a) => a.ownerId === sessionUser.id)
      );
    }
    if (req.method === 'POST' && pathname === '/api/citizen/relief/applications') {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const buf = await readBodyBuffer(req);
      const { fields } = parseMultipart(buf, req.headers['content-type']);
      const now = new Date().toISOString();
      const referenceId = makeRef('RLF');
      const app = {
        id: `rel-${Date.now()}`,
        ownerId: sessionUser.id,
        referenceId,
        programId: fields.programId || 'relief-house-damage',
        programTitle: fields.programTitle || 'Disaster Relief Application',
        applicantName: fields.applicantName || sessionUser.name,
        status: 'submitted',
        submittedAt: now,
        updatedAt: now,
      };
      db.reliefApplications.unshift(app);
      db.reports.unshift({
        id: app.id,
        ownerId: sessionUser.id,
        referenceId,
        category: 'relief',
        title: app.programTitle,
        description: fields.damageSummary || 'Relief assistance application',
        submittedAt: now,
        updatedAt: now,
        status: 'submitted',
        assignedDepartment: 'District Revenue & Relief Disbursement Cell',
        departmentCode: 'DEPT-RELIEF',
        timeline: [{ status: 'submitted', timestamp: now, explanation: 'Relief application submitted.' }],
      });
      saveDb(db);
      return sendJson(req, res, 201, { referenceId, submittedAt: now, status: 'submitted' });
    }
    const relDetailMatch = pathname.match(/^\/api\/citizen\/relief\/applications\/([^/]+)$/);
    if (req.method === 'GET' && relDetailMatch) {
      if (!sessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const id = decodeURIComponent(relDetailMatch[1]);
      const found = db.reliefApplications.find((a) => a.id === id || a.referenceId === id);
      if (!found) return sendJson(req, res, 404, { error: 'Not found' });
      if (found.ownerId !== sessionUser.id) return sendJson(req, res, 403, { error: 'Forbidden' });
      return sendJson(req, res, 200, found);
    }

    // Global Voice Speech-to-Text + Contextual Normalization/Translation (Citizen & Volunteer)
    if (
      req.method === 'POST' &&
      (pathname === '/api/citizen/voice/transcribe' || pathname === '/api/volunteer/voice/transcribe')
    ) {
      const clientKey = req.socket?.remoteAddress || 'local';
      if (!checkRateLimit(`voice:${clientKey}`, 30, 5 * 60 * 1000)) {
        return sendJson(req, res, 429, {
          error: 'Too many voice requests. Please wait a moment.',
          code: 'rate_limited',
        });
      }
      const body = await readJsonBody(req, 6 * 1024 * 1024);
      const language = body.language === 'or' ? 'or' : 'en';
      const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64.trim() : '';
      const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';
      const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm';

      if (audioBase64 && audioBase64.length > 5.5 * 1024 * 1024) {
        return sendJson(req, res, 413, {
          error: 'Audio clip is too large (max 4 MB).',
          code: 'audio_size',
        });
      }

      const result = await transcribeWithDedicatedAsr({
        audioBase64: audioBase64 || undefined,
        mimeType,
        rawText: rawText || undefined,
        targetLanguage: language,
      });

      if (!result.ok) {
        return sendJson(req, res, result.statusCode || 502, {
          error: result.error || 'Voice transcription failed.',
          code: result.code || 'transcription_failed',
        });
      }
      return sendJson(req, res, 200, {
        transcript: result.transcript,
        rawTranscript: result.rawTranscript,
        detectedLanguage: result.detectedLanguage,
        targetLanguage: result.targetLanguage,
        provider: result.provider,
      });
    }

    // Global Voice Text-to-Speech Fallback (Gemini TTS for Odia & unsupported devices)
    if (
      req.method === 'POST' &&
      (pathname === '/api/citizen/voice/speak' || pathname === '/api/volunteer/voice/speak')
    ) {
      const clientKey = req.socket?.remoteAddress || 'local';
      if (!checkRateLimit(`tts:${clientKey}`, 30, 5 * 60 * 1000)) {
        return sendJson(req, res, 429, {
          error: 'Too many speech requests. Please wait a moment.',
          code: 'rate_limited',
        });
      }
      const body = await readJsonBody(req);
      const language = body.language === 'or' ? 'or' : 'en';
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      const result = await synthesizeVoiceSpeech({ text, language });
      if (!result.ok) {
        return sendJson(req, res, result.statusCode || 502, {
          error: result.error || 'Speech synthesis failed.',
          code: result.code || 'tts_failed',
        });
      }
      return sendJson(req, res, 200, {
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        provider: result.provider,
      });
    }

    // =========================================================================
    // Independent Volunteer Portal API (Isolated session cookie & authorization)
    // =========================================================================
    if (req.method === 'POST' && pathname === '/api/volunteer/auth/register') {
      const body = await readJsonBody(req);
      const fullName = String(body.fullName || '').trim();
      const mobile = String(body.mobile || '').replace(/\D/g, '');
      const email = String(body.email || '').trim().toLowerCase();
      const district = String(body.district || '').trim();
      const block = String(body.block || '').trim();
      const area = String(body.area || '').trim();
      const skills = Array.isArray(body.skills)
        ? body.skills.map((s) => String(s).trim()).filter(Boolean)
        : String(body.skills || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
      const availability = String(body.availability || 'flexible').trim();
      const emergencyContact = String(body.emergencyContact || '').trim();
      const password = String(body.password || '');

      if (!fullName || mobile.length !== 10 || !district || !block || !area || password.length < 6) {
        return sendJson(req, res, 400, {
          error:
            'Full name, 10-digit mobile number, district, block, village/area, and password (min 6 chars) are required.',
        });
      }

      const duplicate = (db.volunteers || []).find(
        (v) => v.mobile === mobile || (email && v.email && v.email === email)
      );
      if (duplicate) {
        return sendJson(req, res, 409, {
          error: 'A volunteer account with this mobile number or email already exists.',
        });
      }

      const now = new Date().toISOString();
      const volunteer = {
        id: `vol-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        fullName,
        mobile,
        email,
        district,
        block,
        area,
        skills,
        availability,
        emergencyContact,
        passwordHash: hashPassword(password),
        createdAt: now,
        updatedAt: now,
      };
      db.volunteers = db.volunteers || [];
      db.volunteers.push(volunteer);
      saveDb(db);

      const maxAgeSec = 7 * 24 * 60 * 60;
      const token = signSession({
        id: volunteer.id,
        portal: 'volunteer',
        exp: Date.now() + maxAgeSec * 1000,
      });
      return sendJson(
        req,
        res,
        201,
        {
          id: volunteer.id,
          fullName: volunteer.fullName,
          mobile: volunteer.mobile,
          email: volunteer.email,
          district: volunteer.district,
          block: volunteer.block,
          area: volunteer.area,
          skills: volunteer.skills,
          availability: volunteer.availability,
          emergencyContact: volunteer.emergencyContact,
          createdAt: volunteer.createdAt,
        },
        {
          'Set-Cookie': `${VOLUNTEER_SESSION_COOKIE}=${encodeURIComponent(
            token
          )}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSec}`,
        }
      );
    }

    if (req.method === 'POST' && pathname === '/api/volunteer/auth/login') {
      const body = await readJsonBody(req);
      const identifier = String(body.mobile || body.identifier || '').trim();
      const cleanMobile = identifier.replace(/\D/g, '');
      const password = String(body.password || '');

      if (!identifier || !password) {
        return sendJson(req, res, 400, { error: 'Mobile/email and password are required.' });
      }
      if (!checkRateLimit(`vollogin:${cleanMobile || identifier}`, 12, 10 * 60 * 1000)) {
        return sendJson(req, res, 429, { error: 'Too many login attempts. Try again later.' });
      }

      const volunteer = (db.volunteers || []).find(
        (v) =>
          (cleanMobile.length === 10 && v.mobile === cleanMobile) ||
          (v.email && v.email.toLowerCase() === identifier.toLowerCase())
      );
      if (!volunteer || !verifyPassword(password, volunteer.passwordHash)) {
        return sendJson(req, res, 401, { error: 'Invalid volunteer credentials.' });
      }

      const maxAgeSec = 7 * 24 * 60 * 60;
      const token = signSession({
        id: volunteer.id,
        portal: 'volunteer',
        exp: Date.now() + maxAgeSec * 1000,
      });
      return sendJson(
        req,
        res,
        200,
        {
          id: volunteer.id,
          fullName: volunteer.fullName,
          mobile: volunteer.mobile,
          email: volunteer.email || '',
          district: volunteer.district,
          block: volunteer.block,
          area: volunteer.area,
          skills: volunteer.skills || [],
          availability: volunteer.availability,
          emergencyContact: volunteer.emergencyContact || '',
          createdAt: volunteer.createdAt,
        },
        {
          'Set-Cookie': `${VOLUNTEER_SESSION_COOKIE}=${encodeURIComponent(
            token
          )}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${maxAgeSec}`,
        }
      );
    }

    if (req.method === 'POST' && pathname === '/api/volunteer/auth/logout') {
      const token = getNamedCookie(req, VOLUNTEER_SESSION_COOKIE);
      if (token) revokedSessionTokens.add(token);
      return sendJson(
        req,
        res,
        200,
        { ok: true },
        {
          'Set-Cookie': `${VOLUNTEER_SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
        }
      );
    }

    if (req.method === 'GET' && pathname === '/api/volunteer/auth/me') {
      if (!volunteerSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      return sendJson(req, res, 200, volunteerSessionUser);
    }

    if (req.method === 'PUT' && pathname === '/api/volunteer/profile') {
      if (!volunteerSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const body = await readJsonBody(req);
      const vol = (db.volunteers || []).find((v) => v.id === volunteerSessionUser.id);
      if (!vol) return sendJson(req, res, 404, { error: 'Volunteer not found' });

      if (typeof body.fullName === 'string' && body.fullName.trim()) vol.fullName = body.fullName.trim();
      if (typeof body.email === 'string') vol.email = body.email.trim().toLowerCase();
      if (typeof body.district === 'string' && body.district.trim()) vol.district = body.district.trim();
      if (typeof body.block === 'string' && body.block.trim()) vol.block = body.block.trim();
      if (typeof body.area === 'string' && body.area.trim()) vol.area = body.area.trim();
      if (Array.isArray(body.skills)) {
        vol.skills = body.skills.map((s) => String(s).trim()).filter(Boolean);
      }
      if (typeof body.availability === 'string' && body.availability.trim()) {
        vol.availability = body.availability.trim();
      }
      if (typeof body.emergencyContact === 'string') {
        vol.emergencyContact = body.emergencyContact.trim();
      }
      vol.updatedAt = new Date().toISOString();
      saveDb(db);

      return sendJson(req, res, 200, {
        id: vol.id,
        fullName: vol.fullName,
        mobile: vol.mobile,
        email: vol.email || '',
        district: vol.district,
        block: vol.block,
        area: vol.area,
        skills: vol.skills || [],
        availability: vol.availability,
        emergencyContact: vol.emergencyContact || '',
        createdAt: vol.createdAt,
      });
    }

    if (req.method === 'GET' && pathname === '/api/volunteer/dashboard') {
      if (!volunteerSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const tasks = db.volunteerTasks || [];
      const assignments = db.volunteerAssignments || [];
      const mine = assignments.filter((a) => a.volunteerId === volunteerSessionUser.id);
      const activeAssignments = mine.filter(
        (a) => a.status === 'accepted' || a.status === 'in_progress'
      );
      const completedAssignments = mine.filter((a) => a.status === 'completed');
      const totalHours = mine.reduce((sum, a) => sum + (Number(a.hoursLogged) || 0), 0);
      const areaCounts = new Map();
      for (const task of tasks) {
        areaCounts.set(task.district, (areaCounts.get(task.district) || 0) + 1);
      }
      return sendJson(req, res, 200, {
        volunteer: volunteerSessionUser,
        stats: {
          availableTasks: tasks.length,
          activeTasks: activeAssignments.length,
          completedTasks: completedAssignments.length,
          hoursLogged: Number(totalHours.toFixed(1)),
        },
        notices: (db.alerts || []).slice(0, 3),
        areasNeedingHelp: Array.from(areaCounts.entries()).map(([district, taskCount]) => ({
          district,
          taskCount,
        })),
      });
    }

    if (req.method === 'GET' && pathname === '/api/volunteer/tasks') {
      if (!volunteerSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const assignments = db.volunteerAssignments || [];
      const enriched = (db.volunteerTasks || []).map((task) => {
        const taskAssignments = assignments.filter(
          (a) => a.taskId === task.id && a.status !== 'withdrawn'
        );
        const mine = assignments.find(
          (a) => a.taskId === task.id && a.volunteerId === volunteerSessionUser.id
        );
        return {
          ...task,
          currentVolunteers: taskAssignments.length,
          myAssignment: mine || null,
        };
      });
      return sendJson(req, res, 200, enriched);
    }

    const vTaskAcceptMatch = pathname.match(/^\/api\/volunteer\/tasks\/([^/]+)\/accept$/);
    if (req.method === 'POST' && vTaskAcceptMatch) {
      if (!volunteerSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const taskId = decodeURIComponent(vTaskAcceptMatch[1]);
      const task = (db.volunteerTasks || []).find((t) => t.id === taskId);
      if (!task) return sendJson(req, res, 404, { error: 'Task not found' });

      db.volunteerAssignments = db.volunteerAssignments || [];
      const existing = db.volunteerAssignments.find(
        (a) => a.taskId === taskId && a.volunteerId === volunteerSessionUser.id
      );
      const now = new Date().toISOString();
      if (existing && existing.status !== 'withdrawn') {
        return sendJson(req, res, 200, existing);
      }
      if (existing && existing.status === 'withdrawn') {
        existing.status = 'accepted';
        existing.updatedAt = now;
        existing.history = [
          ...(existing.history || []),
          { status: 'accepted', timestamp: now, note: 'Re-accepted task.' },
        ];
        saveDb(db);
        return sendJson(req, res, 200, existing);
      }

      const assignment = {
        id: `vassign-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        taskId: task.id,
        taskTitle: task.title,
        taskTitleOr: task.titleOr || task.title,
        district: task.district,
        block: task.block,
        location: task.location,
        category: task.category,
        volunteerId: volunteerSessionUser.id,
        volunteerName: volunteerSessionUser.fullName,
        status: 'accepted',
        hoursLogged: 0,
        completionNote: '',
        proofFileName: null,
        acceptedAt: now,
        updatedAt: now,
        completedAt: null,
        history: [{ status: 'accepted', timestamp: now, note: 'Task accepted by volunteer.' }],
      };
      db.volunteerAssignments.unshift(assignment);
      saveDb(db);
      return sendJson(req, res, 201, assignment);
    }

    const vTaskProgMatch = pathname.match(/^\/api\/volunteer\/tasks\/([^/]+)\/progress$/);
    if (req.method === 'POST' && vTaskProgMatch) {
      if (!volunteerSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const taskId = decodeURIComponent(vTaskProgMatch[1]);
      const assignment = (db.volunteerAssignments || []).find(
        (a) => a.taskId === taskId && a.volunteerId === volunteerSessionUser.id
      );
      if (!assignment) {
        return sendJson(req, res, 404, { error: 'You have not accepted this task.' });
      }
      const body = await readJsonBody(req, 6 * 1024 * 1024);
      const nextStatus = String(body.status || '').trim();
      const allowed = ['in_progress', 'completed', 'withdrawn'];
      if (!allowed.includes(nextStatus)) {
        return sendJson(req, res, 400, { error: 'Invalid status transition.' });
      }
      const note = String(body.note || '').trim();
      const hours = Number(body.hoursLogged);
      const now = new Date().toISOString();

      let proofFileName = assignment.proofFileName;
      if (typeof body.proofBase64 === 'string' && body.proofBase64.trim()) {
        const rawBuf = Buffer.from(body.proofBase64.trim(), 'base64');
        if (rawBuf.length > 5 * 1024 * 1024) {
          return sendJson(req, res, 400, { error: 'Proof image exceeds 5 MB limit.' });
        }
        const ext = detectSafeImageExt(rawBuf);
        if (!ext) {
          return sendJson(req, res, 400, { error: 'Unsupported or invalid proof image file.' });
        }
        fs.mkdirSync(VOLUNTEER_PROOFS_DIR, { recursive: true });
        proofFileName = `${assignment.id}-proof.${ext}`;
        fs.writeFileSync(path.join(VOLUNTEER_PROOFS_DIR, proofFileName), rawBuf);
      }

      assignment.status = nextStatus;
      assignment.updatedAt = now;
      if (note) assignment.completionNote = note;
      if (Number.isFinite(hours) && hours >= 0 && hours <= 48) {
        assignment.hoursLogged = hours;
      }
      if (proofFileName) assignment.proofFileName = proofFileName;
      if (nextStatus === 'completed') assignment.completedAt = now;
      assignment.history = [
        ...(assignment.history || []),
        {
          status: nextStatus,
          timestamp: now,
          note: note || `Marked ${nextStatus.replace('_', ' ')}.`,
        },
      ];
      saveDb(db);
      return sendJson(req, res, 200, assignment);
    }

    if (req.method === 'GET' && pathname === '/api/volunteer/activities') {
      if (!volunteerSessionUser) return sendJson(req, res, 401, { error: 'Unauthorized' });
      const mine = (db.volunteerAssignments || []).filter(
        (a) => a.volunteerId === volunteerSessionUser.id
      );
      const totalHours = mine.reduce((sum, a) => sum + (Number(a.hoursLogged) || 0), 0);
      return sendJson(req, res, 200, {
        assignments: mine,
        totalHours: Number(totalHours.toFixed(1)),
        completedCount: mine.filter((a) => a.status === 'completed').length,
      });
    }

    if (req.method === 'GET' && pathname === '/api/volunteer/relief-fund') {
      const accountName = process.env.CM_RELIEF_ACCOUNT_NAME?.trim() || '';
      const bankName = process.env.CM_RELIEF_BANK_NAME?.trim() || '';
      const accountNumber = process.env.CM_RELIEF_ACCOUNT_NUMBER?.trim() || '';
      const ifscCode = process.env.CM_RELIEF_IFSC?.trim() || '';
      const upiId = process.env.CM_RELIEF_UPI?.trim() || '';
      const portalUrl = process.env.CM_RELIEF_PORTAL_URL?.trim() || 'https://cmrfodisha.gov.in';
      const bankConfigured = Boolean(accountName && bankName && accountNumber && ifscCode);

      return sendJson(req, res, 200, {
        title: "Chief Minister's Relief Fund (CMRF), Odisha",
        titleOr: 'ମୁଖ୍ୟମନ୍ତ୍ରୀଙ୍କ ରିଲିଫ୍ ପାଣ୍ଠି (CMRF), ଓଡ଼ିଶା',
        purpose:
          'Supports emergency relief, shelter operations, medical aid, and rehabilitation for disaster-affected citizens in Odisha.',
        purposeOr:
          'ଓଡ଼ିଶାର ବିପର୍ଯ୍ୟୟ ପ୍ରଭାବିତ ନାଗରିକଙ୍କ ପାଇଁ ଜରୁରୀ ରିଲିଫ୍, ଆଶ୍ରୟସ୍ଥଳୀ, ଚିକିତ୍ସା ସହାୟତା ଏବଂ ପୁନର୍ବାସ ପାଇଁ ବ୍ୟବହୃତ ହୁଏ।',
        portalUrl,
        bankConfigured,
        accountName: bankConfigured ? accountName : null,
        bankName: bankConfigured ? bankName : null,
        accountNumber: bankConfigured ? accountNumber : null,
        ifscCode: bankConfigured ? ifscCode : null,
        upiId: upiId || null,
        qrConfigured: false,
      });
    }

    return sendJson(req, res, 404, { error: 'Endpoint not found' });
  } catch (err) {
    const statusCode =
      err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
        ? err.statusCode
        : 500;
    const message =
      statusCode === 400 || statusCode === 413
        ? err.message
        : 'Internal server error';
    return sendJson(req, res, statusCode, { error: message });
  }
});

server.requestTimeout = 30000;
server.headersTimeout = 15000;

function handleGracefulShutdown(signal) {
  console.log(`[SERVER] Received ${signal}; closing HTTP server gracefully...`);
  server.close(() => {
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Odisha Disaster Connect Backend listening on http://0.0.0.0:${PORT}`);
});
