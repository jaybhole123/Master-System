import { loadSchema } from './schemaContext.js';
import { validateSql } from './sqlGuard.js';
import { runReadOnly, MAX_ROWS } from './db.js';
import { chatJson, chatStream } from './llm.js';
import { SQL_SCHEMA, buildSqlSystem, ANSWER_SYSTEM } from './prompts.js';

// POST /api/chat   body: { message, history?: [{ role, content, sql? }], user?: { name, role, department } }
// Replies with a Server-Sent Events stream:
//   {type:'status', text}                       progress ("Reading the database...")
//   {type:'result', columns, rows, truncated, sql}   the table, as soon as the database answered
//   {type:'token', text}                        the written answer, streamed
//   {type:'done', ms} | {type:'error', text}
//
//   question -> AI writes ONE SELECT (from the live schema) -> sqlGuard -> READ ONLY transaction -> AI writes the answer
// Nothing in here is a fixed query: the SQL is generated for every question.

const MAX_MESSAGE = 1000;
const MAX_HISTORY = 6;
const MAX_BODY = 64 * 1024;
const MAX_ATTEMPTS = 3;          // first try + two repairs after a guard/database error
const ROWS_FOR_ANSWER = 60;      // rows the answer-writer gets to see
const RATE_WINDOW_MS = 60_000;
const MAX_PER_USER = 20;         // questions per minute per user name
const MAX_PER_IP = 60;           // per minute per address (an office shares one)
const DEADLINE_MS = 50_000;      // answer before the platform's 60 s limit kills the function

// Per instance only (a serverless cold start resets it): a guard against a runaway client, not a billing control.
const hits = new Map();
const rateLimited = (key, max) => {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) {
    for (const [k, times] of hits) if (now - times[times.length - 1] >= RATE_WINDOW_MS) hits.delete(k);
  }
  return recent.length > max;
};

const readBody = (req) =>
  new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new Error('Request too large')); req.destroy(); } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });

const sendJson = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};

const clip = (v, n) => String(v ?? '').slice(0, n);
// one line, no control characters
const plain = (v, n) =>
  Array.from(clip(v, n), (ch) => {
    const c = ch.charCodeAt(0);
    return c < 32 || c === 127 || c === 0x2028 || c === 0x2029 ? ' ' : ch;
  }).join('').replace(/ {2,}/g, ' ').trim();

// only columns that are quantities or amounts get a total (never ids, rates, percentages or codes)
const SUMMABLE = /(qty|quantity|amount|amt|total|_wt$|^wt$|weight|freight|expense|expenses|cost|count|balance|pending|dispatched|received|paid|credit|debit|diesel)/i;

// column totals computed by the system, so the writer never has to add numbers itself
function columnTotals(columns, rows, truncated) {
  if (truncated || rows.length < 2) return {};
  const totals = {};
  columns.forEach((name, i) => {
    if (!SUMMABLE.test(name)) return;
    let sum = 0;
    let seen = 0;
    for (const row of rows) {
      const v = row[i];
      if (v === null || v === undefined || v === '') continue;
      if (typeof v === 'boolean' || !/^-?\d+(\.\d+)?$/.test(String(v))) return;
      sum += Number(v);
      seen++;
    }
    if (seen > 0) totals[name] = Math.round(sum * 1000) / 1000;
  });
  return totals;
}

// Setup problems are safe to show (they say what is missing, never a secret) and save a round trip to the logs.
// Anything else stays generic in the browser; the full error goes to the server log.
const setupMessage = (e) => {
  const m = String(e?.message || '');
  if (/SUPABASE_DB_URL is not set/.test(m)) return 'Chatbot setup incomplete: SUPABASE_DB_URL is not set on the server.';
  if (/OPENAI_API_KEY is not set/.test(m)) return 'Chatbot setup incomplete: OPENAI_API_KEY is not set on the server.';
  if (/administrative role/.test(m)) return 'Chatbot setup: SUPABASE_DB_URL must use the chatbot_readonly role, not an admin role.';
  if (e?.code === '28P01' || /password authentication failed/i.test(m)) return 'Chatbot setup: the database login in SUPABASE_DB_URL was rejected (wrong user or password).';
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|connection timeout|Connection terminated/i.test(m)) return 'The database could not be reached. Please try again in a moment.';
  if (/incorrect api key|invalid_api_key/i.test(m)) return 'Chatbot setup: the OpenAI key was rejected.';
  if (/model .*(does not exist|not found)|do not have access to model/i.test(m)) return 'Chatbot setup: the configured OpenAI model is not available for this key.';
  return null;
};

// GET /api/chat           -> which settings exist (booleans only)
// GET /api/chat?check=1   -> also tries the database login and the role, and says what is wrong in plain words
async function handleHealth(req, res, env) {
  const out = { configured: { SUPABASE_DB_URL: !!env.SUPABASE_DB_URL, OPENAI_API_KEY: !!String(env.OPENAI_API_KEY || '').trim() } };
  if (/(^|[?&])check=1/.test(req.url || '')) {
    const ip = String(req.headers?.['x-real-ip'] || String(req.headers?.['x-forwarded-for'] || '').split(',').pop() || req.socket?.remoteAddress || '').trim();
    if (rateLimited('health:' + (ip || 'unknown'), 6)) return sendJson(res, 429, { error: 'Too many checks. Please wait a minute.' });
    try {
      const schema = await loadSchema(env);
      out.database = 'ok';
      out.tables = schema.tables.size;
    } catch (e) {
      out.database = setupMessage(e) || 'error (see the server log)';
      console.log(JSON.stringify({ chat: true, health: true, error: clip(e.message, 300) }));
    }
  }
  return sendJson(res, 200, out);
}

export async function handleChat(req, res, env) {
  if (req.method === 'GET') return handleHealth(req, res, env);
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'POST or GET only' });

  let payload;
  try {
    if (req.body && typeof req.body === 'object') payload = req.body;
    else if (typeof req.body === 'string') payload = JSON.parse(req.body);
    else payload = JSON.parse(await readBody(req));
  } catch (e) { return sendJson(res, 400, { error: e.message }); }

  const message = clip(payload?.message, MAX_MESSAGE + 1).trim();
  if (!message) return sendJson(res, 400, { error: 'message is required' });
  if (message.length > MAX_MESSAGE) return sendJson(res, 400, { error: `Please keep the question under ${MAX_MESSAGE} characters.` });

  const user = {
    name: plain(payload?.user?.name, 80),
    role: plain(payload?.user?.role, 40),
    department: plain(payload?.user?.department, 60),
  };
  // the platform's own header (Vercel sets x-real-ip); the left-most x-forwarded-for entry is client-controlled
  const ip = String(req.headers?.['x-real-ip'] || String(req.headers?.['x-forwarded-for'] || '').split(',').pop() || req.socket?.remoteAddress || '').trim();
  if (rateLimited('ip:' + (ip || 'unknown'), MAX_PER_IP) || (user.name && rateLimited('user:' + user.name, MAX_PER_USER))) {
    return sendJson(res, 429, { error: 'Too many questions. Please wait a minute.' });
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();
  const send = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`);

  const sqlModel = env.CHAT_SQL_MODEL || 'gpt-5.6-sol';
  const answerModel = env.CHAT_ANSWER_MODEL || 'gpt-5.6-terra';
  const sqlEffort = env.CHAT_SQL_EFFORT || 'low';
  const answerEffort = env.CHAT_ANSWER_EFFORT || 'low';

  const started = Date.now();
  const audit = { chat: true, user: user.name || ip, q: clip(message, 300) };
  const abort = new AbortController();
  let timedOut = false;
  const deadline = setTimeout(() => { timedOut = true; abort.abort(); }, DEADLINE_MS);
  res.on('close', () => abort.abort());

  try {
    send({ type: 'status', text: 'Samajh raha hoon…' });
    const schema = await loadSchema(env);

    const history = (Array.isArray(payload?.history) ? payload.history : []).slice(-MAX_HISTORY).map((h) => {
      if (h?.role === 'assistant') {
        const text = h.sql ? '(For context, the previous question was answered with this SQL: ' + plain(h.sql, 3000) + ')' : plain(h.content, 600);
        return { role: 'assistant', content: text || '(no answer)' };
      }
      return { role: 'user', content: plain(h?.content, MAX_MESSAGE) };
    });

    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const who = user.name ? `Current user: ${user.name}${user.role ? ` (${user.role}${user.department ? `, ${user.department}` : ''})` : ''}.` : '';
    const messages = [
      { role: 'system', content: buildSqlSystem(schema.text) },
      ...history,
      { role: 'user', content: `Today is ${today} (India). ${who}\nQuestion: ${message}` },
    ];

    let plan;
    let result = null;
    let lastError = '';
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      plan = await chatJson(env, { model: sqlModel, messages, schemaName: 'sql_plan', schema: SQL_SCHEMA, effort: sqlEffort, signal: abort.signal });
      if (plan.action !== 'query') break;

      const checked = validateSql(plan.sql, schema);
      let problem = '';
      if (!checked.ok) {
        problem = `The SQL was rejected: ${checked.error}`;
      } else {
        send({ type: 'status', text: 'Database se data la raha hoon…' });
        try {
          result = { ...(await runReadOnly(env, checked.sql)), sql: checked.sql };
          audit.sql = checked.sql;
          break;
        } catch (e) {
          problem = `The database returned an error: ${clip(e.message, 300)}`;
        }
      }
      lastError = problem;
      audit.retry = (audit.retry || 0) + 1;
      messages.push({ role: 'assistant', content: JSON.stringify(plan) });
      messages.push({ role: 'user', content: `${problem}\nWrite a corrected query (or action "clarify" / "refuse" if it cannot be done).` });
    }

    if (plan.action === 'clarify' || plan.action === 'refuse') {
      audit.action = plan.action;
      send({ type: 'token', text: plan.action === 'clarify' ? plan.clarification || 'Thoda aur detail batayein.' : plan.reason || 'Ye jaankari chatbot se available nahi hai.' });
      send({ type: 'done', ms: Date.now() - started });
      return;
    }

    if (!result) {
      audit.error = lastError;
      send({ type: 'token', text: 'Maaf kijiye, is sawal ka jawab nikaalne me dikkat aayi. Kripya sawal thoda alag tarah se poochhiye.' });
      send({ type: 'done', ms: Date.now() - started });
      return;
    }

    audit.action = 'query';
    audit.rows = result.rows.length;
    send({ type: 'result', columns: result.columns, numeric: result.numeric, rows: result.rows, truncated: result.truncated, sql: result.sql });
    send({ type: 'status', text: 'Jawab taiyaar kar raha hoon…' });

    const totals = columnTotals(result.columns, result.rows, result.truncated);
    const data = {
      question: message,
      sql: result.sql,
      row_count: result.rows.length,
      cut_off_at_max_rows: result.truncated ? MAX_ROWS : false,
      columns: result.columns,
      rows_shown_to_you: result.rows.slice(0, ROWS_FOR_ANSWER),
      rows_not_shown_to_you: Math.max(0, result.rows.length - ROWS_FOR_ANSWER),
      column_totals: totals,
    };
    await chatStream(env, {
      model: answerModel,
      effort: answerEffort,
      signal: abort.signal,
      messages: [{ role: 'system', content: ANSWER_SYSTEM }, { role: 'user', content: JSON.stringify(data) }],
      onToken: (text) => send({ type: 'token', text }),
    });
    send({ type: 'done', ms: Date.now() - started });
  } catch (e) {
    audit.error = timedOut ? 'deadline' : clip(e.message, 300);
    if (timedOut) send({ type: 'error', text: 'Is sawal me bahut time lag raha hai. Kripya sawal chhota ya aasan karke poochhiye.' });
    else if (!abort.signal.aborted) send({ type: 'error', text: setupMessage(e) || 'Kuch gadbad ho gayi. Thodi der baad dobara koshish karein.' });
  } finally {
    clearTimeout(deadline);
    audit.ms = Date.now() - started;
    console.log(JSON.stringify(audit));
    res.end();
  }
}
