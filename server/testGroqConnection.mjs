import './env.mjs';

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = process.env.GROQ_CHAT_MODEL?.trim() || 'openai/gpt-oss-20b';
const TIMEOUT_MS = 15000;

async function testGroqConnection() {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    console.error('Groq test failed: GROQ_API_KEY is not set in environment.');
    process.exit(1);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: MODEL,
        messages: [
          {
            role: 'user',
            content: 'Reply with exactly: Groq connection successful.',
          },
        ],
        temperature: 0,
        max_tokens: 512,
      }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const errType = data?.error?.type || data?.error?.code || 'http_error';
      console.error(`Groq test failed: HTTP ${response.status} (${errType})`);
      process.exit(1);
    }

    const reply = String(data?.choices?.[0]?.message?.content || '').trim();
    if (!reply) {
      console.error('Groq test failed: Empty or invalid response payload.');
      process.exit(1);
    }

    console.log(`Model: ${data?.model || MODEL}`);
    console.log(`Reply: ${reply}`);
    if (reply !== 'Groq connection successful.' && reply !== 'Groq connection successful') {
      console.error('Groq test failed: Unexpected reply text.');
      process.exit(1);
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      console.error(`Groq test failed: Request timed out after ${TIMEOUT_MS}ms.`);
    } else {
      console.error('Groq test failed: Network or fetch error.');
    }
    process.exit(1);
  } finally {
    clearTimeout(timer);
  }
}

await testGroqConnection();
