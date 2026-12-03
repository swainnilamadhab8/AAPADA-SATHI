import type { Language } from '../i18n/types';
import { getApiBaseUrl } from './alertsService';

export type AiQuickActionId =
  | 'shelters'
  | 'report_damage'
  | 'need_assistance'
  | 'missing_person'
  | 'my_reports'
  | 'alerts'
  | 'emergency_map';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  status?: 'sent' | 'error';
  sourceName?: string;
  sourceUpdatedAt?: string;
  quickActions?: AiQuickActionId[];
  isEmergencyGuidance?: boolean;
  feedback?: 'helpful' | 'unhelpful';
}

export type SendAiResult =
  | {
      ok: true;
      reply: string;
      sourceName?: string;
      sourceUpdatedAt?: string;
      modelName?: string;
      quickActions?: AiQuickActionId[];
    }
  | {
      ok: false;
      reason:
        | 'ai_unavailable'
        | 'rate_limited'
        | 'quota_exceeded'
        | 'timeout'
        | 'network_error'
        | 'invalid_api_key'
        | 'model_unavailable'
        | 'upstream_error';
    };

export function getAiChatEndpoint(): string | null {
  const custom = import.meta.env.VITE_AI_CHAT_API_URL as string | undefined;
  if (custom && custom.trim().length > 0) {
    return custom.trim();
  }
  const base = getApiBaseUrl();
  return base ? `${base}/api/citizen/ai-sahayata` : null;
}

export function detectEmergencyKeywords(text: string): boolean {
  const lower = text.toLowerCase();
  const keywords = [
    'trapped',
    'drowning',
    'urgent',
    'rescue',
    'sos',
    'bleeding',
    'unconscious',
    'emergency',
    'danger',
    'fire',
    'flood',
    'cyclone',
    'ambulance',
    'snake',
    'electric',
    'collapse',
    'ଫସି',
    'ଉଦ୍ଧାର',
    'ଜରୁରୀ',
    'ବିପଦ',
    'ଆମ୍ବୁଲାନ୍ସ',
    'ବନ୍ୟା',
    'ବାତ୍ୟା',
    'ନିଆଁ',
    'ସାପ',
    'ବିଦ୍ୟୁତ୍',
    'ବୁଡ଼ି',
  ];
  return keywords.some((kw) => lower.includes(kw));
}

export function detectRelevantQuickActions(text: string): AiQuickActionId[] {
  const lower = text.toLowerCase();
  const actions: AiQuickActionId[] = [];

  if (lower.includes('shelter') || lower.includes('stay') || lower.includes('ଆଶ୍ରୟ')) {
    actions.push('shelters');
  }
  if (
    lower.includes('damage') ||
    lower.includes('pole') ||
    lower.includes('tree') ||
    lower.includes('road') ||
    lower.includes('କ୍ଷତି') ||
    lower.includes('ଗଛ')
  ) {
    actions.push('report_damage');
  }
  if (
    lower.includes('assist') ||
    lower.includes('food') ||
    lower.includes('water') ||
    lower.includes('medical') ||
    lower.includes('help') ||
    lower.includes('ସାହାଯ୍ୟ') ||
    lower.includes('ଖାଦ୍ୟ')
  ) {
    actions.push('need_assistance');
  }
  if (lower.includes('missing') || lower.includes('family') || lower.includes('ନିଖୋଜ')) {
    actions.push('missing_person');
  }
  if (
    lower.includes('status') ||
    lower.includes('complaint') ||
    lower.includes('my report') ||
    lower.includes('ସ୍ଥିତି') ||
    lower.includes('ରିପୋର୍ଟ')
  ) {
    actions.push('my_reports');
  }
  if (lower.includes('alert') || lower.includes('warning') || lower.includes('ସତର୍କତା')) {
    actions.push('alerts');
  }
  if (lower.includes('map') || lower.includes('ମାନଚିତ୍ର')) {
    actions.push('emergency_map');
  }

  return Array.from(new Set(actions)).slice(0, 3);
}

export async function sendAiMessage(
  message: string,
  language: Language,
  recentHistory: Array<{ role: 'user' | 'assistant'; text: string }>,
  voiceAssistMode = false
): Promise<SendAiResult> {
  const endpoint = getAiChatEndpoint();
  if (!endpoint) {
    return { ok: false, reason: 'ai_unavailable' };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 50000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      credentials: 'include',
      signal: controller.signal,
      body: JSON.stringify({
        message: message.trim(),
        language,
        history: recentHistory.slice(-8),
        voiceAssistMode,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      code?: string;
      reply?: string;
      sourceName?: string;
      sourceUpdatedAt?: string;
      modelName?: string;
      quickActions?: AiQuickActionId[];
    };

    if (!response.ok) {
      const knownReasons = [
        'ai_unavailable',
        'rate_limited',
        'quota_exceeded',
        'timeout',
        'network_error',
        'invalid_api_key',
        'model_unavailable',
        'upstream_error',
      ] as const;
      const reason = knownReasons.find((candidate) => candidate === data.code);
      if (reason) return { ok: false, reason };
      if (response.status === 429) return { ok: false, reason: 'rate_limited' };
      return { ok: false, reason: 'network_error' };
    }

    if (!data.reply || !data.reply.trim()) {
      return { ok: false, reason: 'network_error' };
    }

    return {
      ok: true,
      reply: data.reply,
      sourceName: data.sourceName,
      sourceUpdatedAt: data.sourceUpdatedAt,
      modelName: data.modelName,
      quickActions: data.quickActions,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, reason: 'timeout' };
    }
    return { ok: false, reason: 'network_error' };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSttSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function startSpeechRecognition(
  language: Language,
  onTranscript: (text: string) => void,
  onError: () => void,
  onEnd: () => void
): (() => void) | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    onError();
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = language === 'or' ? 'or-IN' : 'en-IN';
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let committed = false;
  let lastInterim = '';

  recognition.onresult = (event) => {
    const first = event.results[0]?.[0]?.transcript;
    if (!first) return;
    const isFinal = (event.results[0] as unknown as { isFinal?: boolean })?.isFinal;
    if (isFinal !== false) {
      if (!committed) {
        committed = true;
        onTranscript(first.trim());
      }
    } else {
      lastInterim = first.trim();
    }
  };
  recognition.onerror = () => onError();
  recognition.onend = () => {
    if (!committed && lastInterim) {
      committed = true;
      onTranscript(lastInterim);
    }
    onEnd();
  };

  recognition.start();
  return () => recognition.stop();
}
