export const ROUTES = {
  welcome: '/welcome',
  home: '/',
  dashboard: '/dashboard',
  map: '/map',
  recoveryMap: '/recovery-map',
  recoveryDetail: '/recovery-map/:id',
  report: '/report',
  reportHouse: '/report/house',
  reportCrop: '/report/crop',
  reportLivestock: '/report/livestock',
  emergencyReport: '/emergency-report',
  needAssistance: '/need-assistance',
  missingPerson: '/missing-person',
  myReports: '/my-reports',
  reportDetail: '/my-reports/:id',
  aiSahayata: '/ai-sahayata',
  alerts: '/alerts',
  alertDetail: '/alerts/:id',
  shelters: '/shelters',
  shelterDetail: '/shelters/:id',
  guides: '/guides',
  guideDetail: '/guides/:id',
  volunteer: '/volunteer',
  relief: '/relief',
  reliefDetail: '/relief/:id',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  activity: '/activity',
  profile: '/profile',
  editProfile: '/profile/edit',
  settings: '/settings',
  designSystem: '/design-system',
} as const;

export function alertDetailPath(id: string): string {
  return `/alerts/${encodeURIComponent(id)}`;
}

export function shelterDetailPath(id: string): string {
  return `/shelters/${encodeURIComponent(id)}`;
}

export function recoveryDetailPath(id: string): string {
  return `/recovery-map/${encodeURIComponent(id)}`;
}

export function reportDetailPath(id: string): string {
  return `/my-reports/${encodeURIComponent(id)}`;
}

export function guideDetailPath(id: string): string {
  return `/guides/${encodeURIComponent(id)}`;
}

export function reliefDetailPath(id: string): string {
  return `/relief/${encodeURIComponent(id)}`;
}
