import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type TextSizeOption = 'standard' | 'large' | 'xlarge';

export interface AccessibilitySettings {
  textSize: TextSizeOption;
  highContrast: boolean;
  reducedMotion: boolean;
  simpleMode: boolean;
  voiceAssistant: boolean;
}

const STORAGE_KEY = 'odc_accessibility_v1';

const DEFAULT_SETTINGS: AccessibilitySettings = {
  textSize: 'standard',
  highContrast: false,
  reducedMotion: false,
  simpleMode: false,
  voiceAssistant: false,
};

function loadAccessibility(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
      return {
        textSize:
          parsed.textSize === 'large' || parsed.textSize === 'xlarge'
            ? parsed.textSize
            : 'standard',
        highContrast: Boolean(parsed.highContrast),
        reducedMotion: Boolean(parsed.reducedMotion),
        simpleMode: Boolean(parsed.simpleMode),
        voiceAssistant: Boolean(parsed.voiceAssistant),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_SETTINGS;
}

interface AccessibilityContextValue {
  settings: AccessibilitySettings;
  setTextSize: (size: TextSizeOption) => void;
  setHighContrast: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setSimpleMode: (enabled: boolean) => void;
  setVoiceAssistant: (enabled: boolean) => void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | undefined>(undefined);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AccessibilitySettings>(loadAccessibility);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('text-large', settings.textSize === 'large');
    root.classList.toggle('text-xlarge', settings.textSize === 'xlarge');
    root.classList.toggle('high-contrast', settings.highContrast);
    root.classList.toggle('reduced-motion', settings.reducedMotion);
    root.classList.toggle('simple-mode', settings.simpleMode);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  const value = useMemo<AccessibilityContextValue>(
    () => ({
      settings,
      setTextSize: (textSize) => setSettings((s) => ({ ...s, textSize })),
      setHighContrast: (highContrast) => setSettings((s) => ({ ...s, highContrast })),
      setReducedMotion: (reducedMotion) => setSettings((s) => ({ ...s, reducedMotion })),
      setSimpleMode: (simpleMode) => setSettings((s) => ({ ...s, simpleMode })),
      setVoiceAssistant: (voiceAssistant) => setSettings((s) => ({ ...s, voiceAssistant })),
    }),
    [settings]
  );

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error('useAccessibility must be used within an AccessibilityProvider');
  }
  return ctx;
}
