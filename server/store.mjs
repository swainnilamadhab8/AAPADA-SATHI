import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'data', 'db.json');

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function hashAadhaarPrototypeRef(digits) {
  return crypto
    .createHash('sha256')
    .update(`odc-aadhaar-proto:${digits}`)
    .digest('hex');
}

function createSeedData() {
  const now = new Date().toISOString();
  return {
    users: [
      {
        id: 'citizen-demo-1',
        phone: '9876543210',
        aadhaarRef: hashAadhaarPrototypeRef('123456789012'),
        aadhaarLast4: '9012',
        aadhaarVerified: true,
        aadhaarVerificationMode: 'MOCK_PROTOTYPE',
        aadhaarVerifiedAt: now,
        passwordHash: hashPassword('Citizen@1234'),
        sessionVersion: 1,
        name: 'Subham Mohanty',
        email: 'subham.mohanty@example.in',
        district: 'Puri',
        block: 'Gop',
        gramPanchayat: 'Konark NAC / Junei',
        village: 'Konark',
        preferredLanguage: 'en',
        verified: true,
        createdAt: '2026-05-12',
      },
    ],
    alerts: [
      {
        id: 'alert-imd-cyclone-1',
        title: 'Cyclone Warning: Coastal Odisha Districts',
        odiaTitle: 'ବାତ୍ୟା ସତର୍କତା: ଉପକୂଳ ଓଡ଼ିଶା ଜିଲ୍ଲା',
        severity: 'warning',
        category: 'cyclone',
        affectedAreas: ['Puri', 'Khordha', 'Jagatsinghpur', 'Kendrapara'],
        issuedAt: now,
        issuingAuthority: 'IMD Bhubaneswar / OSDMA',
        source: 'IMD Bhubaneswar / OSDMA',
        shortDescription:
          'Gusty winds (75–90 kmph) and heavy rainfall expected along coastal Odisha over the next 24 hours.',
        odiaShortDescription:
          'ଆଗାମୀ ୨୪ ଘଣ୍ଟା ମଧ୍ୟରେ ଉପକୂଳ ଓଡ଼ିଶାରେ ପ୍ରବଳ ବର୍ଷା ଓ ୭୫-୯୦ କି.ମି. ବେଗରେ ପବନ ସମ୍ଭାବନା।',
        message:
          'Gusty winds (75–90 kmph) and heavy rainfall expected along coastal Odisha over the next 24 hours. Move to the nearest cyclone shelter if in low-lying or kutcha housing.',
        odiaMessage:
          'ଆଗାମୀ ୨୪ ଘଣ୍ଟା ମଧ୍ୟରେ ଉପକୂଳ ଓଡ଼ିଶାରେ ପ୍ରବଳ ବର୍ଷା ଓ ୭୫-୯୦ କି.ମି. ବେଗରେ ପବନ ସମ୍ଭାବନା। ନିଚ୍ଚା ଅଞ୍ଚଳ କିମ୍ବା କଚ୍ଚା ଘରେ ଥିଲେ ନିକଟସ୍ଥ ବାତ୍ୟା ଆଶ୍ରୟସ୍ଥଳୀକୁ ଯାଆନ୍ତୁ।',
        recommendedActions: [
          'Keep emergency kit, medicines, and dry food ready.',
          'Stay away from damaged electric poles and fallen trees.',
          'Call 112 or 1070 for immediate emergency rescue.',
        ],
        odiaRecommendedActions: [
          'ଜରୁରୀକାଳୀନ କିଟ୍, ଔଷଧ ଏବଂ ଶୁଖିଲା ଖାଦ୍ୟ ପ୍ରସ୍ତୁତ ରଖନ୍ତୁ।',
          'ଭଙ୍ଗା ବିଦ୍ୟୁତ୍ ଖୁଣ୍ଟ ଏବଂ ପଡ଼ିଥିବା ଗଛଠାରୁ ଦୂରରେ ରୁହନ୍ତୁ।',
          'ତୁରନ୍ତ ଉଦ୍ଧାର ପାଇଁ ୧୧୨ କିମ୍ବା ୧୦୭୦ କୁ କଲ୍ କରନ୍ତୁ।',
        ],
        hasMapInfo: true,
      },
      {
        id: 'alert-osdma-flood-2',
        title: 'River Water Level Watch — Mahanadi Delta',
        odiaTitle: 'ନଦୀ ଜଳସ୍ତର ସତର୍କତା — ମହାନଦୀ ଅବବାହିକା',
        severity: 'advisory',
        category: 'flood',
        affectedAreas: ['Cuttack', 'Puri', 'Kendrapara'],
        issuedAt: now,
        issuingAuthority: 'OSDMA Flood Control Cell',
        source: 'OSDMA Flood Control Cell',
        shortDescription:
          'Moderate rise in water levels observed in low-lying deltaic pockets.',
        odiaShortDescription:
          'ନିଚ୍ଚା ଡେଲ୍ଟା ଅଞ୍ଚଳରେ ଜଳସ୍ତର ସାମାନ୍ୟ ବୃଦ୍ଧି ପାଇଛି।',
        message:
          'Moderate rise in water levels observed in low-lying deltaic pockets. Avoid crossing flooded causeways and follow local block announcements.',
        odiaMessage:
          'ନିଚ୍ଚା ଡେଲ୍ଟା ଅଞ୍ଚଳରେ ଜଳସ୍ତର ସାମାନ୍ୟ ବୃଦ୍ଧି ପାଇଛି। ବନ୍ୟା ପାଣି ଥିବା ରାସ୍ତା ପାର ହୁଅନ୍ତୁ ନାହିଁ।',
        recommendedActions: [
          'Boil or chlorinate drinking water before use.',
          'Move livestock and essential documents to higher ground.',
        ],
        odiaRecommendedActions: [
          'ପିଇବା ପାଣିକୁ ଫୁଟାଇ କିମ୍ବା ବିଶୋଧନ କରି ବ୍ୟବହାର କରନ୍ତୁ।',
          'ଗୃହପାଳିତ ପଶୁ ଓ ଜରୁରୀ କାଗଜପତ୍ର ଉଚ୍ଚ ସ୍ଥାନକୁ ନିଅନ୍ତୁ।',
        ],
        hasMapInfo: true,
      },
    ],
    alertHistory: [
      {
        id: 'alert-hist-1',
        title: 'Power Restoration Advisory — Puri Sadar',
        odiaTitle: 'ବିଦ୍ୟୁତ୍ ପୁନରୁଦ୍ଧାର ସୂଚନା — ପୁରୀ ସଦର',
        severity: 'info',
        category: 'general',
        affectedAreas: ['Puri Sadar', 'Konark Road'],
        issuedAt: '2026-11-23T10:30:00Z',
        issuingAuthority: 'TPCODL / OSDMA',
        source: 'TPCODL / OSDMA',
        shortDescription:
          'Feeder inspection underway after squally weather. Report fallen poles via Emergency Report.',
        odiaShortDescription:
          'ଝଡ଼ ପରେ ବିଦ୍ୟୁତ୍ ଫିଡର୍ ଯାଞ୍ଚ ଚାଲିଛି। ପଡ଼ିଥିବା ଖୁଣ୍ଟ ବିଷୟରେ ଜରୁରୀ ରିପୋର୍ଟରେ ଜଣାନ୍ତୁ।',
        message:
          'Feeder inspection underway after squally weather. Report fallen poles via Emergency Report or Personal Damage Report.',
        odiaMessage:
          'ଝଡ଼ ପରେ ବିଦ୍ୟୁତ୍ ଫିଡର୍ ଯାଞ୍ଚ ଚାଲିଛି। ପଡ଼ିଥିବା ଖୁଣ୍ଟ ବିଷୟରେ ଜରୁରୀ ରିପୋର୍ଟରେ ଜଣାନ୍ତୁ।',
        recommendedActions: ['Stay clear of downed overhead wires.'],
        odiaRecommendedActions: ['ପଡ଼ିଥିବା ବିଦ୍ୟୁତ୍ ତାରଠାରୁ ଦୂରରେ ରୁହନ୍ତୁ।'],
        receivedDate: '2026-11-23',
      },
    ],
    shelters: [
      {
        id: 'shelter-puri-1',
        name: 'Multipurpose Cyclone Shelter, Konark',
        nameOr: 'ବହୁମୁଖୀ ବାତ୍ୟା ଆଶ୍ରୟସ୍ଥଳୀ, କୋଣାର୍କ',
        address: 'Near Konark NAC High School, Puri District',
        addressOr: 'କୋଣାର୍କ ଏନଏସି ହାଇସ୍କୁଲ ନିକଟ, ପୁରୀ ଜିଲ୍ଲା',
        locality: 'Konark, Puri',
        district: 'Puri',
        latitude: 19.8876,
        longitude: 86.0945,
        capacity: 450,
        occupied: 185,
        status: 'available',
        facilities: ['drinking_water', 'food', 'medical', 'electricity', 'toilets', 'women_safe'],
        contactPhone: '06752-222107',
        lastUpdated: now,
      },
      {
        id: 'shelter-khordha-2',
        name: 'BJB Nagar Relief & Cyclone Centre',
        nameOr: 'ବିଜେବି ନଗର ରିଲିଫ୍ ଓ ବାତ୍ୟା କେନ୍ଦ୍ର',
        address: 'BJB Nagar Govt School Campus, Bhubaneswar',
        addressOr: 'ବିଜେବି ନଗର ସରକାରୀ ସ୍କୁଲ କ୍ୟାମ୍ପସ୍, ଭୁବନେଶ୍ୱର',
        locality: 'Bhubaneswar, Khordha',
        district: 'Khordha',
        latitude: 20.2528,
        longitude: 85.8396,
        capacity: 300,
        occupied: 255,
        status: 'limited',
        facilities: ['drinking_water', 'food', 'electricity', 'toilets'],
        contactPhone: '0674-2431077',
        lastUpdated: now,
      },
      {
        id: 'shelter-kendrapara-3',
        name: 'Rajnagar Coastal Cyclone Shelter',
        nameOr: 'ରାଜନଗର ଉପକୂଳ ବାତ୍ୟା ଆଶ୍ରୟସ୍ଥଳୀ',
        address: 'Block Office Road, Rajnagar, Kendrapara',
        addressOr: 'ବ୍ଲକ୍ ଅଫିସ୍ ରୋଡ୍, ରାଜନଗର, କେନ୍ଦ୍ରାପଡ଼ା',
        locality: 'Rajnagar, Kendrapara',
        district: 'Kendrapara',
        latitude: 20.5702,
        longitude: 86.8172,
        capacity: 500,
        occupied: 140,
        status: 'available',
        facilities: ['drinking_water', 'food', 'medical', 'electricity', 'toilets', 'generator'],
        contactPhone: '06727-232107',
        lastUpdated: now,
      },
      {
        id: 'shelter-cuttack-4',
        name: 'Barabati Flood & Relief Shelter',
        nameOr: 'ବାରବାଟୀ ବନ୍ୟା ଓ ରିଲିଫ୍ ଆଶ୍ରୟସ୍ଥଳୀ',
        address: 'Near Barabati Stadium Gate 3, Cuttack',
        addressOr: 'ବାରବାଟୀ ଷ୍ଟାଡିୟମ୍ ଗେଟ୍ ୩ ନିକଟ, କଟକ',
        locality: 'Cuttack',
        district: 'Cuttack',
        latitude: 20.4789,
        longitude: 85.8686,
        capacity: 350,
        occupied: 350,
        status: 'full',
        facilities: ['drinking_water', 'food', 'medical', 'toilets'],
        contactPhone: '0671-2507107',
        lastUpdated: now,
      },
    ],
    recoveryReports: [
      {
        id: 'rec-1',
        referenceId: 'ODC-DMG-2026-101',
        category: 'electric_pole',
        title: '11kV Electric Pole Leaning Near Market Chhak',
        description: 'Broken feeder line and leaning pole blocking roadside.',
        locality: 'Konark, Puri',
        latitude: 19.8902,
        longitude: 86.0981,
        status: 'in_progress',
        verificationTier: 'verified',
        assignedDepartment: 'TPCODL / Energy & Power Restoration Wing',
        departmentCode: 'DEPT-ENERGY',
        submittedAt: '2026-11-24T09:15:00Z',
        updatedAt: now,
      },
      {
        id: 'rec-2',
        referenceId: 'ODC-DMG-2026-102',
        category: 'tree',
        title: 'Uprooted Banyan Tree Blocking Block Approach Road',
        description: 'Large tree across two-lane village road; ambulance access blocked.',
        locality: 'Nimapada, Puri',
        latitude: 20.0581,
        longitude: 86.0085,
        status: 'verified',
        verificationTier: 'verified',
        assignedDepartment: 'Odisha Forest Dept & ODRAF Tree Clearance Unit',
        departmentCode: 'DEPT-FOREST-ODRAF',
        submittedAt: '2026-11-24T11:40:00Z',
        updatedAt: now,
      },
    ],
    reports: [],
    reliefPrograms: [
      {
        id: 'relief-house-damage',
        title: 'Kutcha / Pucca House Damage Assistance',
        titleOr: 'ଘର କ୍ଷତି ସହାୟତା ଯୋଜନା',
        category: 'housing',
        summary: 'Financial assistance under SDRF norms for verified cyclone/flood house damage.',
        summaryOr: 'ବାତ୍ୟା/ବନ୍ୟାରେ କ୍ଷତିଗ୍ରସ୍ତ ଘର ପାଇଁ SDRF ନିୟମ ଅନୁଯାୟୀ ଆର୍ଥିକ ସହାୟତା।',
        eligibility: [
          'Odisha resident in notified cyclone/flood affected area',
          'Verified damage photo or field inspection record',
        ],
        eligibilityOr: [
          'ବିଜ୍ଞପିତ ବାତ୍ୟା/ବନ୍ୟା ପ୍ରଭାବିତ ଅଞ୍ଚଳର ଓଡ଼ିଶା ବାସିନ୍ଦା',
          'ଯାଞ୍ଚ ହୋଇଥିବା କ୍ଷତି ଫଟୋ କିମ୍ବା କ୍ଷେତ୍ର ପରିଦର୍ଶନ ରିପୋର୍ଟ',
        ],
        requiredDocs: ['Aadhaar / Voter ID', 'Bank Passbook (DBT)', 'Damage Photo'],
        requiredDocsOr: ['ଆଧାର / ଭୋଟର ଆଇଡି', 'ବ୍ୟାଙ୍କ ପାସବୁକ୍ (DBT)', 'କ୍ଷତି ଫଟୋ'],
        status: 'open',
      },
      {
        id: 'relief-emergency-ration',
        title: 'Emergency Dry Ration & Polythene Kit',
        titleOr: 'ଜରୁରୀକାଳୀନ ଶୁଖିଲା ରାସନ ଓ ପଲିଥିନ୍ କିଟ୍',
        category: 'food_shelter',
        summary: 'Immediate relief packet for displaced families in shelters or inundated wards.',
        summaryOr: 'ଆଶ୍ରୟସ୍ଥଳୀ କିମ୍ବା ଜଳମଗ୍ନ ଅଞ୍ଚଳର ବିସ୍ଥାପିତ ପରିବାର ପାଇଁ ତୁରନ୍ତ ସହାୟତା।',
        eligibility: ['Displaced or flood-affected household'],
        eligibilityOr: ['ବିସ୍ଥାପିତ କିମ୍ବା ବନ୍ୟା ପ୍ରଭାବିତ ପରିବାର'],
        requiredDocs: ['Ration Card or Ward Verification'],
        requiredDocsOr: ['ରାସନ କାର୍ଡ କିମ୍ବା ୱାର୍ଡ ପ୍ରମାଣପତ୍ର'],
        status: 'open',
      },
    ],
    reliefApplications: [],
    volunteerOpportunities: [
      {
        id: 'vol-opp-1',
        title: 'Shelter Support & Elderly Assistance',
        titleOr: 'ଆଶ୍ରୟସ୍ଥଳୀ ସହାୟତା ଓ ବରିଷ୍ଠ ନାଗରିକ ସେବା',
        district: 'Puri',
        role: 'shelter_support',
        description: 'Assist elderly citizens and families with drinking water, registration, and seating.',
        descriptionOr: 'ଆଶ୍ରୟସ୍ଥଳୀରେ ବରିଷ୍ଠ ନାଗରିକ ଓ ପରିବାରକୁ ପାନୀୟ ଜଳ ଏବଂ ପଞ୍ଜୀକରଣରେ ସାହାଯ୍ୟ କରନ୍ତୁ।',
        urgency: 'high',
      },
      {
        id: 'vol-opp-2',
        title: 'Post-Cyclone Road & Tree Survey',
        titleOr: 'ବାତ୍ୟା ପରବର୍ତ୍ତୀ ରାସ୍ତା ଓ ଗଛ ସର୍ଭେ',
        district: 'Khordha',
        role: 'damage_survey',
        description: 'Document blocked village roads and fallen trees with geotagged photos.',
        descriptionOr: 'ଅବରୋଧ ରାସ୍ତା ଓ ପଡ଼ିଥିବା ଗଛର ଫଟୋ ଉଠାଇ ରିପୋର୍ଟ କରନ୍ତୁ।',
        urgency: 'medium',
      },
    ],
    volunteerProfiles: {},
    volunteerInterests: [],
    volunteers: [],
    volunteerTasks: [
      {
        id: 'vtask-1',
        title: 'Cyclone Shelter Drinking Water & Seating Support',
        titleOr: 'ବାତ୍ୟା ଆଶ୍ରୟସ୍ଥଳୀରେ ପାନୀୟ ଜଳ ଓ ବସିବା ସହାୟତା',
        category: 'shelter_support',
        description: 'Assist arriving families and elderly residents with drinking water, seating, and basic registration at the shelter desk.',
        descriptionOr: 'ଆଶ୍ରୟସ୍ଥଳୀରେ ପହଞ୍ଚୁଥିବା ପରିବାର ଓ ବରିଷ୍ଠ ନାଗରିକଙ୍କୁ ପାନୀୟ ଜଳ, ବସିବା ଏବଂ ପଞ୍ଜୀକରଣରେ ସାହାଯ୍ୟ କରନ୍ତୁ।',
        district: 'Puri',
        block: 'Gop',
        location: 'Multipurpose Cyclone Shelter, Konark',
        requiredVolunteers: 6,
        priority: 'high',
        status: 'available',
        instructions: 'Report to the Shelter Coordinator with your volunteer ID. Prioritize elderly, pregnant women, and children.',
        instructionsOr: 'ଆପଣଙ୍କ ସ୍ୱେଚ୍ଛାସେବୀ ଆଇଡି ସହ ଆଶ୍ରୟସ୍ଥଳୀ ସମନ୍ୱୟକାରୀଙ୍କୁ ରିପୋର୍ଟ କରନ୍ତୁ। ବରିଷ୍ଠ ନାଗରିକ ଓ ଶିଶୁଙ୍କୁ ପ୍ରାଥମିକତା ଦିଅନ୍ତୁ।',
        coordinatorName: 'DEOC Puri Volunteer Desk',
        coordinatorPhone: '1077',
        shiftDetails: '08:00 AM – 02:00 PM',
        createdAt: now,
        isDemoData: true,
      },
      {
        id: 'vtask-2',
        title: 'Dry Ration & Drinking Water Packet Distribution',
        titleOr: 'ଶୁଖିଲା ରାସନ ଓ ପାନୀୟ ଜଳ ପ୍ୟାକେଟ୍ ବଣ୍ଟନ',
        category: 'food_distribution',
        description: 'Help load, verify count, and distribute sealed dry ration and water packets in flood-affected wards.',
        descriptionOr: 'ବନ୍ୟା ପ୍ରଭାବିତ ୱାର୍ଡରେ ଶୁଖିଲା ରାସନ ଓ ପାନୀୟ ଜଳ ପ୍ୟାକେଟ୍ ବଣ୍ଟନରେ ସାହାଯ୍ୟ କରନ୍ତୁ।',
        district: 'Cuttack',
        block: 'Cuttack Sadar',
        location: 'Ward 14 Community Hall, Cuttack',
        requiredVolunteers: 8,
        priority: 'critical',
        status: 'available',
        instructions: 'Maintain distribution log sheet and ensure sealed water bottles are handed out intact.',
        instructionsOr: 'ବଣ୍ଟନ ତାଲିକା ରଖନ୍ତୁ ଏବଂ ସିଲ୍ ହୋଇଥିବା ପାଣି ବୋତଲ ସୁରକ୍ଷିତ ଭାବେ ଦିଅନ୍ତୁ।',
        coordinatorName: 'District Relief Cell Cuttack',
        coordinatorPhone: '1077',
        shiftDetails: '09:00 AM – 04:00 PM',
        createdAt: now,
        isDemoData: true,
      },
      {
        id: 'vtask-3',
        title: 'Elderly & Mobility Assistance Check-ins',
        titleOr: 'ବରିଷ୍ଠ ନାଗରିକ ଓ ଦିବ୍ୟାଙ୍ଗ ସହାୟତା',
        category: 'elderly_assistance',
        description: 'Check on registered elderly households, assist with safe movement to relief centres, and note urgent medicine needs.',
        descriptionOr: 'ବରିଷ୍ଠ ନାଗରିକଙ୍କ ଘରକୁ ଯାଇ ସୁରକ୍ଷିତ ସ୍ଥାନାନ୍ତର ଓ ଜରୁରୀ ଔଷଧ ଆବଶ୍ୟକତା ବିଷୟରେ ଜଣାନ୍ତୁ।',
        district: 'Khordha',
        block: 'Bhubaneswar',
        location: 'BJB Nagar Relief & Cyclone Centre',
        requiredVolunteers: 4,
        priority: 'high',
        status: 'available',
        instructions: 'Work in pairs and escalate medical emergencies immediately to 108 or 112.',
        instructionsOr: 'ଦୁଇଜଣ ମିଶି କାମ କରନ୍ତୁ ଏବଂ ଚିକିତ୍ସା ଜରୁରୀ ହେଲେ ତୁରନ୍ତ ୧୦୮ ବା ୧୧୨ କୁ କଲ୍ କରନ୍ତୁ।',
        coordinatorName: 'Bhubaneswar EOC Desk',
        coordinatorPhone: '1070',
        shiftDetails: '10:00 AM – 03:00 PM',
        createdAt: now,
        isDemoData: true,
      },
      {
        id: 'vtask-4',
        title: 'Post-Storm Debris Cleanup & Approach Road Clearing',
        titleOr: 'ଝଡ଼ ପରବର୍ତ୍ତୀ ସଫେଇ ଓ ରାସ୍ତା ସଫା ସହାୟତା',
        category: 'cleanup_recovery',
        description: 'Assist local teams with clearing non-electrical branches and debris from village approach roads.',
        descriptionOr: 'ଗାଁ ରାସ୍ତାରୁ ଭାଙ୍ଗିଥିବା ଡାଳ ଓ ଅଳିଆ ସଫା କରିବାରେ ସ୍ଥାନୀୟ ଦଳକୁ ସାହାଯ୍ୟ କରନ୍ତୁ (ବିଦ୍ୟୁତ୍ ତାରଠାରୁ ଦୂରେ ରୁହନ୍ତୁ)।',
        district: 'Kendrapara',
        block: 'Rajnagar',
        location: 'Block Office Road, Rajnagar',
        requiredVolunteers: 10,
        priority: 'medium',
        status: 'available',
        instructions: 'Do NOT touch downed electric wires or poles. Report electrical hazards immediately via 112.',
        instructionsOr: 'ପଡ଼ିଥିବା ବିଦ୍ୟୁତ୍ ତାର କିମ୍ବା ଖୁଣ୍ଟକୁ ଛୁଅନ୍ତୁ ନାହିଁ। ତୁରନ୍ତ ୧୧୨ ରେ ଜଣାନ୍ତୁ।',
        coordinatorName: 'Rajnagar Block Coordinator',
        coordinatorPhone: '1077',
        shiftDetails: '07:30 AM – 12:30 PM',
        createdAt: now,
        isDemoData: true,
      },
    ],
    volunteerAssignments: [],
    assistanceContacts: [
      {
        category: 'rescue',
        phone: '112',
        departmentName: 'National Emergency Response & ODRAF Rescue',
        departmentNameOr: 'ଜାତୀୟ ଜରୁରୀକାଳୀନ ଉଦ୍ଧାର ଓ ODRAF',
        sourceName: 'OSDMA / Govt of Odisha',
      },
      {
        category: 'medical',
        phone: '108',
        departmentName: '108 Emergency Medical Ambulance Service',
        departmentNameOr: '୧୦୮ ଜରୁରୀକାଳୀନ ଆମ୍ବୁଲାନ୍ସ ସେବା',
        sourceName: 'Health & Family Welfare Dept, Odisha',
      },
      {
        category: 'food_water',
        phone: '1070',
        departmentName: 'OSDMA State Emergency Control Room (Relief & Supplies)',
        departmentNameOr: 'OSDMA ରାଜ୍ୟ ଜରୁରୀକାଳୀନ ନିୟନ୍ତ୍ରଣ କକ୍ଷ',
        sourceName: 'OSDMA Official Directory',
      },
      {
        category: 'shelter',
        phone: '1077',
        departmentName: 'District Emergency Operations Centre (Shelter Desk)',
        departmentNameOr: 'ଜିଲ୍ଲା ଜରୁରୀକାଳୀନ ପରିଚାଳନା କେନ୍ଦ୍ର (DEOC)',
        sourceName: 'District Administration, Odisha',
      },
      {
        category: 'other',
        phone: '1070',
        departmentName: 'OSDMA State Disaster Helpline',
        departmentNameOr: 'OSDMA ରାଜ୍ୟ ବିପର୍ଯ୍ୟୟ ହେଲ୍ପଲାଇନ୍',
        sourceName: 'OSDMA Official Directory',
      },
    ],
    photoHashes: {},
  };
}

const DB_BACKUP_PATH = path.join(__dirname, 'data', 'db.json.bak');
const DB_TMP_PATH = path.join(__dirname, 'data', 'db.json.tmp');

function normalizeDbCollections(parsed) {
  const seed = createSeedData();
  if (!Array.isArray(parsed.users)) parsed.users = seed.users;
  if (!Array.isArray(parsed.reports)) parsed.reports = [];
  if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
  if (!Array.isArray(parsed.volunteers)) parsed.volunteers = [];
  if (!Array.isArray(parsed.volunteerTasks) || parsed.volunteerTasks.length === 0) {
    parsed.volunteerTasks = seed.volunteerTasks;
  }
  if (!Array.isArray(parsed.volunteerAssignments)) parsed.volunteerAssignments = [];
  if (!parsed.photoHashes || typeof parsed.photoHashes !== 'object') parsed.photoHashes = {};
  return parsed;
}

export function loadDb() {
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    if (fs.existsSync(DB_BACKUP_PATH)) {
      try {
        const recovered = normalizeDbCollections(JSON.parse(fs.readFileSync(DB_BACKUP_PATH, 'utf8')));
        fs.writeFileSync(DB_PATH, JSON.stringify(recovered, null, 2), 'utf8');
        console.warn('[DB] Recovered missing db.json from db.json.bak');
        return recovered;
      } catch {
        // Fall through to seed
      }
    }
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    return normalizeDbCollections(parsed);
  } catch (err) {
    // Preserve corrupted file for forensics instead of silently wiping data
    try {
      const corruptCopy = `${DB_PATH}.corrupt.${Date.now()}`;
      fs.copyFileSync(DB_PATH, corruptCopy);
      console.error(`[DB] Corrupted db.json preserved at ${corruptCopy}:`, err?.message || err);
    } catch {
      // Ignore copy error
    }
    if (fs.existsSync(DB_BACKUP_PATH)) {
      try {
        const recovered = normalizeDbCollections(JSON.parse(fs.readFileSync(DB_BACKUP_PATH, 'utf8')));
        fs.writeFileSync(DB_PATH, JSON.stringify(recovered, null, 2), 'utf8');
        console.warn('[DB] Restored db.json from db.json.bak after corruption');
        return recovered;
      } catch {
        // Fall through if backup also unreadable
      }
    }
    const seed = createSeedData();
    fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf8');
    return seed;
  }
}

export function saveDb(db) {
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const serialized = JSON.stringify(db, null, 2);
  // Write to temp file first, refresh rolling backup, then atomically rename
  fs.writeFileSync(DB_TMP_PATH, serialized, 'utf8');
  if (fs.existsSync(DB_PATH)) {
    try {
      fs.copyFileSync(DB_PATH, DB_BACKUP_PATH);
    } catch {
      // Non-fatal if backup copy fails
    }
  }
  fs.renameSync(DB_TMP_PATH, DB_PATH);
}
