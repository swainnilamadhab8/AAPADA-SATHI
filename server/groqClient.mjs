export const GROQ_DEFAULT_MODEL =
  process.env.GROQ_CHAT_MODEL?.trim() || 'openai/gpt-oss-20b';

export function isGroqConfigured() {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

/**
 * Reusable native-fetch client for Groq's OpenAI-compatible chat completions API.
 * Reads GROQ_API_KEY strictly from process.env and never logs or returns secrets.
 */
export async function callGroqChat({
  messages,
  model,
  temperature = 0.2,
  maxTokens = 800,
  timeoutMs = 15000,
  jsonMode = false,
}) {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    return {
      ok: false,
      statusCode: 500,
      code: 'missing_api_key',
      error: 'Groq API key is not configured on the backend server.',
    };
  }

  const chosenModel =
    (typeof model === 'string' && model.trim()) ||
    process.env.GROQ_CHAT_MODEL?.trim() ||
    GROQ_DEFAULT_MODEL;

  const safeTimeout = Number.isFinite(Number(timeoutMs))
    ? Math.max(3000, Math.min(Number(timeoutMs), 60000))
    : 15000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), safeTimeout);

  try {
    const payload = {
      model: chosenModel,
      messages,
      temperature,
      max_tokens: maxTokens,
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    };

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify(payload),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return { ok: false, statusCode: 401, code: 'invalid_api_key' };
      }
      if (response.status === 429) {
        return { ok: false, statusCode: 429, code: 'quota_exceeded' };
      }
      if (response.status === 404) {
        return { ok: false, statusCode: 503, code: 'model_unavailable' };
      }
      return { ok: false, statusCode: 502, code: 'upstream_error' };
    }

    const content = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!content) {
      return { ok: false, statusCode: 502, code: 'empty_response' };
    }

    return {
      ok: true,
      content,
      model: String(data?.model || chosenModel),
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { ok: false, statusCode: 504, code: 'timeout' };
    }
    return { ok: false, statusCode: 502, code: 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}
