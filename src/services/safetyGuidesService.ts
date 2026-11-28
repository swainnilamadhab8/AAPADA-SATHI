import {
  GUIDES_CACHE_VERSION,
  PREPAREDNESS_CHECKLIST,
  SAFETY_GUIDES,
  type SafetyGuide,
} from '../data/safetyGuidesData';
import { getApiBaseUrl } from './alertsService';

const GUIDES_CACHE_KEY = 'odc_safety_guides_cache';
const CHECKLIST_KEY = 'odc_preparedness_checklist_v1';
const SAVED_GUIDES_KEY = 'odc_saved_guides_v1';
const RECENT_GUIDES_KEY = 'odc_recent_guides_v1';

export interface CachedGuidesResult {
  guides: SafetyGuide[];
  cacheVersion: string;
  fromCache: boolean;
}

export async function loadSafetyGuides(): Promise<CachedGuidesResult> {
  const baseUrl = getApiBaseUrl();
  if (baseUrl && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const response = await fetch(`${baseUrl}/api/citizen/safety-guides`, {
        headers: { Accept: 'application/json' },
      });
      if (response.ok) {
        const data = (await response.json()) as unknown;
        if (Array.isArray(data) && data.length > 0) {
          try {
            localStorage.setItem(
              GUIDES_CACHE_KEY,
              JSON.stringify({ version: GUIDES_CACHE_VERSION, guides: data })
            );
          } catch {
            // Ignore cache errors
          }
          return {
            guides: data as SafetyGuide[],
            cacheVersion: GUIDES_CACHE_VERSION,
            fromCache: false,
          };
        }
      }
    } catch {
      // Fallback to local cached/bundled educational guides
    }
  }

  try {
    const raw = localStorage.getItem(GUIDES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { version?: string; guides?: SafetyGuide[] };
      if (Array.isArray(parsed.guides) && parsed.guides.length > 0) {
        return {
          guides: parsed.guides,
          cacheVersion: parsed.version || GUIDES_CACHE_VERSION,
          fromCache: true,
        };
      }
    }
  } catch {
    // Ignore cache read errors
  }

  return {
    guides: SAFETY_GUIDES,
    cacheVersion: GUIDES_CACHE_VERSION,
    fromCache: true,
  };
}

export function loadChecklistState(): Set<string> {
  try {
    const raw = localStorage.getItem(CHECKLIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const validIds = new Set(PREPAREDNESS_CHECKLIST.map((i) => i.id));
        return new Set(
          parsed.filter((id): id is string => typeof id === 'string' && validIds.has(id))
        );
      }
    }
  } catch {
    // Ignore storage errors
  }
  return new Set();
}

export function saveChecklistState(ids: Set<string>): void {
  try {
    localStorage.setItem(CHECKLIST_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedGuideIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SAVED_GUIDES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return new Set(parsed.filter((id): id is string => typeof id === 'string'));
      }
    }
  } catch {
    // Ignore
  }
  return new Set();
}

export function saveGuideIds(ids: Set<string>): void {
  try {
    localStorage.setItem(SAVED_GUIDES_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore
  }
}

export function loadRecentGuideIds(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_GUIDES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === 'string');
      }
    }
  } catch {
    // Ignore
  }
  return [];
}

export function recordRecentGuide(id: string): string[] {
  const prev = loadRecentGuideIds().filter((item) => item !== id);
  const next = [id, ...prev].slice(0, 4);
  try {
    localStorage.setItem(RECENT_GUIDES_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}
