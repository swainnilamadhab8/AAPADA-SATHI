import type { Language } from '../i18n/types';
import { encodeAudioBlobForAsr } from '../utils/audioWavEncoder';
import { getApiBaseUrl } from './alertsService';

export interface VoiceTranscriptionResult {
  transcript: string;
  rawTranscript?: string;
  detectedLanguage?: string;
  targetLanguage: Language;
  provider?: string;
}

export async function transcribeVoiceClip(
  blob: Blob,
  language: Language,
  endpointPath = '/api/citizen/voice/transcribe'
): Promise<VoiceTranscriptionResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error('voice_unavailable');
  if (blob.size === 0 || blob.size > 4 * 1024 * 1024) throw new Error('audio_size');

  let audioBase64 = '';
  let mimeType = blob.type.split(';')[0] || 'audio/webm';
  if (language === 'or') {
    const encoded = await encodeAudioBlobForAsr(blob);
    audioBase64 = encoded.audioBase64;
    mimeType = encoded.mimeType;
  } else {
    audioBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('audio_read'));
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const comma = dataUrl.indexOf(',');
        if (comma < 0) reject(new Error('audio_read'));
        else resolve(dataUrl.slice(comma + 1));
      };
      reader.readAsDataURL(blob);
    });
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(`${baseUrl}${endpointPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'include',
      signal: controller.signal,
      body: JSON.stringify({
        audioBase64,
        mimeType,
        language,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      transcript?: string;
      rawTranscript?: string;
      detectedLanguage?: string;
      targetLanguage?: Language;
      provider?: string;
      code?: string;
    };
    if (!response.ok || !data.transcript?.trim()) {
      if (response.status === 429 || data.code === 'rate_limited') {
        throw new Error('rate_limited');
      }
      if (response.status === 422 || data.code === 'no_speech') {
        throw new Error('no_speech');
      }
      if (response.status === 401 || data.code === 'invalid_api_key') {
        throw new Error('invalid_api_key');
      }
      if (response.status === 503 || data.code === 'ai_unavailable') {
        throw new Error('voice_unavailable');
      }
      throw new Error('transcription_failed');
    }
    return {
      transcript: data.transcript.trim(),
      rawTranscript: data.rawTranscript,
      detectedLanguage: data.detectedLanguage,
      targetLanguage: data.targetLanguage || language,
      provider: data.provider,
    };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('transcription_timeout');
    }
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function transliterateOdiaText(
  rawText: string,
  endpointPath = '/api/citizen/voice/transcribe'
): Promise<VoiceTranscriptionResult> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) throw new Error('voice_unavailable');
  const clean = rawText.trim();
  if (!clean) throw new Error('no_speech');

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${baseUrl}${endpointPath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      credentials: 'include',
      signal: controller.signal,
      body: JSON.stringify({ rawText: clean, language: 'or' }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      transcript?: string;
      rawTranscript?: string;
      detectedLanguage?: string;
      provider?: string;
      code?: string;
    };
    if (!response.ok || !data.transcript?.trim()) {
      throw new Error(data.code || 'transcription_failed');
    }
    return {
      transcript: data.transcript.trim(),
      rawTranscript: data.rawTranscript || clean,
      detectedLanguage: data.detectedLanguage || 'or',
      targetLanguage: 'or',
      provider: data.provider,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
