export const tokens = {
  colors: {
    navy: {
      900: '#101F3C',
      800: '#182D54',
    },
    royal: {
      600: '#2459B8',
      700: '#1D4899',
      50: '#EEF4FC',
    },
    teal: {
      600: '#13A89E',
      700: '#0E857D',
      50: '#EDF9F8',
    },
    surface: {
      canvas: '#F3F6FA',
      card: '#FFFFFF',
      muted: '#E8EEF5',
      border: '#DCE3EC',
    },
    text: {
      primary: '#0F172A',
      secondary: '#334155',
      muted: '#64748B',
      inverse: '#FFFFFF',
    },
    semantic: {
      danger: '#DC2626',
      dangerSoft: '#FEF2F2',
      warning: '#D97706',
      warningSoft: '#FFFBEB',
      success: '#059669',
      successSoft: '#ECFDF5',
    },
  },
  spacing: {
    pageX: '16px',
    sectionGap: '20px',
    cardPadding: '16px',
  },
  radii: {
    card: '16px',
    button: '12px',
    pill: '9999px',
  },
  touchTarget: {
    minHeight: '48px',
    primaryHeight: '56px',
  },
} as const;
