const API_URL = 'https://api.openai.com/v1/chat/completions';

const requireKey = (env) => {
  const key = (env.OPENAI_API_KEY || '').trim();
  if (!key) throw new Error('OPENAI_API_KEY is not set on the server.');
  return key;
};

const apiError = async (res) => {
  const json = await res.json().catch(() => ({}));
  return new Error(json?.error?.message || `OpenAI error ${res.status}`);
};

const baseBody = ({ model, messages, effort }) => {
  const body = { model, messages };
  if (effort) body.reasoning_effort = effort;
  return body;
};

/** One call that must return JSON matching `schema` (strict). */
export async function chatJson(env, { model, messages, schemaName, schema, effort, signal }) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${requireKey(env)}` },
    body: JSON.stringify({
      ...baseBody({ model, messages, effort }),
      response_format: { type: 'json_schema', json_schema: { name: schemaName, strict: true, schema } },
    }),
    signal,
  });
  if (!res.ok) throw await apiError(res);
  const msg = (await res.json()).choices?.[0]?.message;
  if (msg?.refusal) throw new Error(`The AI declined: ${msg.refusal}`);
  return JSON.parse(msg?.content || '{}');
}

/** Streams the answer text; onToken(text) is called as pieces arrive. Returns the full text. */
export async function chatStream(env, { model, messages, effort, onToken, signal }) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${requireKey(env)}` },
    body: JSON.stringify({ ...baseBody({ model, messages, effort }), stream: true }),
    signal,
  });
  if (!res.ok) throw await apiError(res);

  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true });
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return full;
      try {
        const piece = JSON.parse(data).choices?.[0]?.delta?.content;
        if (piece) { full += piece; onToken(piece); }
      } catch { /* partial line, ignore */ }
    }
  }
  return full;
}
