import pg from 'pg';

// Read-only execution of one already-validated SELECT.
// Even if the guard and the database role were both wrong, the transaction itself is READ ONLY and is always rolled back.

export const MAX_ROWS = 200;
const STATEMENT_TIMEOUT_MS = 8000;

let pool = null;
let poolUrl = '';

const getPool = (env) => {
  const url = env.SUPABASE_DB_URL;
  if (!url) throw new Error('SUPABASE_DB_URL is not set on the server.');
  if (!pool || poolUrl !== url) {
    pool = new pg.Pool({
      connectionString: url,
      ssl: { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 20000,
    });
    // an idle client dropped by the pooler must not crash the process
    pool.on('error', () => {});
    poolUrl = url;
  }
  return pool;
};

// date / timestamp / interval come back as the database's own text instead of JS Dates (no timezone shifts)
const TEXT_OIDS = new Set([1082, 1114, 1184, 1186]);
// column types the widget may format as numbers (int2/int4/int8/float4/float8/numeric)
const NUMERIC_OIDS = new Set([20, 21, 23, 700, 701, 1700]);

const types = {
  getTypeParser: (oid, format) => (TEXT_OIDS.has(oid) ? (v) => v : pg.types.getTypeParser(oid, format)),
};

/** Runs a read-only query inside a READ ONLY transaction and always rolls back. */
export async function runReadOnly(env, sql, { maxRows = MAX_ROWS } = {}) {
  const client = await getPool(env).connect();
  let failed = false;
  try {
    await client.query('BEGIN READ ONLY');
    await client.query(`SET LOCAL statement_timeout = ${STATEMENT_TIMEOUT_MS}`);
    await client.query('SET LOCAL lock_timeout = 2000');
    await client.query("SET LOCAL TIME ZONE 'Asia/Kolkata'"); // "aaj" / current_date mean the Indian date
    const text = `select * from (${sql.replace(/;\s*$/, '')}) as chat_q limit ${maxRows + 1}`;
    const res = await client.query({ text, rowMode: 'array', types });
    const truncated = res.rows.length > maxRows;
    return {
      columns: res.fields.map((f) => f.name),
      numeric: res.fields.map((f) => NUMERIC_OIDS.has(f.dataTypeID)),
      rows: truncated ? res.rows.slice(0, maxRows) : res.rows,
      truncated,
    };
  } catch (err) {
    failed = true;
    throw err;
  } finally {
    try { await client.query('ROLLBACK'); } catch { /* connection already gone */ }
    client.release(failed ? true : undefined);
  }
}

/** Used by the schema loader: several read-only queries in one transaction. */
export async function withReadOnly(env, fn) {
  const client = await getPool(env).connect();
  let failed = false;
  try {
    await client.query('BEGIN READ ONLY');
    await client.query(`SET LOCAL statement_timeout = ${STATEMENT_TIMEOUT_MS * 2}`);
    return await fn((text, params) => client.query({ text, values: params, types }));
  } catch (err) {
    failed = true;
    throw err;
  } finally {
    try { await client.query('ROLLBACK'); } catch { /* ignore */ }
    client.release(failed ? true : undefined);
  }
}

let roleChecked = '';

/**
 * Refuses to run as an administrative database role. The chatbot must connect as the column-restricted chatbot_readonly role;
 * with postgres / service-role credentials every blocked column would be one guard bug away from leaking.
 * (Set CHAT_ALLOW_ADMIN_ROLE=true only on a developer machine.)
 */
export async function assertSafeRole(env) {
  if (roleChecked === env.SUPABASE_DB_URL) return;
  if (String(env.CHAT_ALLOW_ADMIN_ROLE).toLowerCase() === 'true') { roleChecked = env.SUPABASE_DB_URL; return; }
  const rows = (await withReadOnly(env, (q) => q('select current_user as name, r.rolsuper, r.rolbypassrls from pg_roles r where r.rolname = current_user'))).rows;
  const role = rows[0];
  if (!role || role.rolsuper || role.rolbypassrls || role.name === 'postgres') {
    throw new Error(`SUPABASE_DB_URL connects as "${role?.name}", an administrative role. Use the chatbot_readonly role (see CHATBOT.md).`);
  }
  roleChecked = env.SUPABASE_DB_URL;
}
