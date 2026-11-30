import { withReadOnly, assertSafeRole } from './db.js';
import { isBlockedTable, isBlockedColumn } from './access.js';

// Builds the "database map" the AI writes SQL against, from the LIVE database (not from Sql.query, which has drifted).
//   - only the columns the chatbot_readonly role can actually see (information_schema is privilege-filtered),
//   - minus everything in access.js,
//   - with primary keys, foreign keys and the real values of status-like columns, so "pending" / "done" map to real data.
// Cached for a few minutes: new tables or columns show up without any code change. One load at a time; if a reload fails
// the previous map keeps being used.

const TTL_MS = 10 * 60 * 1000;
const SHORT_TTL_MS = 60 * 1000;   // used while the status values could not be read, so they are retried soon
let cache = null;
let inflight = null;

// Columns whose few distinct values are worth showing (controlled vocabularies; never names or free text)
const VOCAB_COLUMN = /(^|_)(status|state|stage|mode|type|frequency|category|priority|grade|payment_mode|payment_status|billing_mode|unit|done|approved|approval)(_|$)/i;
const MAX_ENUM_VALUES = 12;
const MAX_ENUM_LENGTH = 40;
const VOCAB_BATCH = 20;           // columns per query, so one slow table cannot sink them all

const TYPE_NAMES = {
  'timestamp with time zone': 'timestamptz',
  'timestamp without time zone': 'timestamp',
  'character varying': 'text',
  'character': 'text',
  'double precision': 'float',
  'integer': 'int',
  'smallint': 'int',
  'boolean': 'bool',
};

const quoteIdent = (s) => `"${String(s).replace(/"/g, '""')}"`;
const quoteLiteral = (s) => `'${String(s).replace(/'/g, "''")}'`;

async function loadVocab(env, tables) {
  const parts = [];
  tables.forEach((cols, table) => {
    cols.forEach((c) => {
      if (c.enumType || !VOCAB_COLUMN.test(c.name) || !/^(text|bool)$/.test(c.type)) return;
      parts.push(`select ${quoteLiteral(table)} as t, ${quoteLiteral(c.name)} as c, array_agg(distinct v) as vals from (select ${quoteIdent(c.name)}::text as v from ${quoteIdent(table)} limit 5000) s where v is not null`);
    });
  });

  const vocab = {};
  let complete = true;
  const batches = [];
  for (let i = 0; i < parts.length; i += VOCAB_BATCH) batches.push(parts.slice(i, i + VOCAB_BATCH));
  await Promise.all(batches.map(async (batch) => {
    try {
      const rows = (await withReadOnly(env, (q) => q(batch.join('\nunion all\n')))).rows;
      rows.forEach((r) => {
        const all = r.vals || [];
        const vals = all.filter((v) => v.length <= MAX_ENUM_LENGTH);
        if (vals.length > 0 && vals.length <= MAX_ENUM_VALUES && vals.length === all.length) vocab[`${r.t}.${r.c}`] = vals.sort();
      });
    } catch (e) {
      complete = false;
      console.warn('[chatbot] status values skipped for one batch:', e.message); // the map still works without them
    }
  }));
  return { vocab, complete };
}

async function loadFromDb(env) {
  await assertSafeRole(env);

  const base = await withReadOnly(env, async (q) => {
    const columns = (await q(`
      select c.table_name, c.column_name, c.data_type, c.udt_name
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name and t.table_type = 'BASE TABLE'
      where c.table_schema = 'public'
      order by c.table_name, c.ordinal_position`)).rows;

    const keys = (await q(`
      select cl.relname as table_name, a.attname as column_name, con.contype
      from pg_constraint con
      join pg_class cl on cl.oid = con.conrelid
      join pg_namespace n on n.oid = cl.relnamespace
      join lateral unnest(con.conkey) as k(attnum) on true
      join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.attnum
      where con.contype = 'p' and n.nspname = 'public'`)).rows;

    const fks = (await q(`
      select cl.relname as table_name, a.attname as column_name, fcl.relname as ref_table, fa.attname as ref_column
      from pg_constraint con
      join pg_class cl on cl.oid = con.conrelid
      join pg_namespace n on n.oid = cl.relnamespace
      join pg_class fcl on fcl.oid = con.confrelid
      join lateral unnest(con.conkey, con.confkey) as k(attnum, fattnum) on true
      join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.attnum
      join pg_attribute fa on fa.attrelid = con.confrelid and fa.attnum = k.fattnum
      where con.contype = 'f' and n.nspname = 'public'`)).rows;

    const enumLabels = {};
    (await q(`
      select t.typname, array_agg(e.enumlabel::text order by e.enumsortorder) as labels
      from pg_type t join pg_enum e on e.enumtypid = t.oid
      join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' group by t.typname`)).rows
      .forEach((r) => { enumLabels[r.typname] = r.labels; });

    return { columns, keys, fks, enumLabels };
  });

  // keep only what is allowed
  const tables = new Map();
  const restricted = new Set(); // tables that lost a column: wildcards and whole-row references are refused on them
  base.columns.forEach((c) => {
    if (isBlockedColumn(c.table_name, c.column_name)) restricted.add(c.table_name);
    if (isBlockedTable(c.table_name) || isBlockedColumn(c.table_name, c.column_name)) return;
    if (!tables.has(c.table_name)) tables.set(c.table_name, []);
    tables.get(c.table_name).push({
      name: c.column_name,
      type: c.data_type === 'USER-DEFINED' ? c.udt_name : (TYPE_NAMES[c.data_type] || c.data_type),
      enumType: c.data_type === 'USER-DEFINED' ? c.udt_name : null,
    });
  });

  const pk = new Set(base.keys.map((k) => `${k.table_name}.${k.column_name}`));
  const allowedFks = base.fks.filter((f) => tables.has(f.table_name) && tables.has(f.ref_table)
    && !isBlockedColumn(f.table_name, f.column_name) && !isBlockedColumn(f.ref_table, f.ref_column));

  // real values of status-like text columns
  const { vocab, complete } = await loadVocab(env, tables);

  const lines = [];
  tables.forEach((cols, table) => {
    const defs = cols.map((c) => {
      let d = `${c.name} ${c.type}`;
      if (pk.has(`${table}.${c.name}`)) d += ' pk';
      const values = c.enumType ? base.enumLabels[c.enumType] : vocab[`${table}.${c.name}`];
      if (values) d += ` {${values.join('|')}}`;
      return d;
    });
    lines.push(`${table}(${defs.join(', ')})`);
  });
  const fkLines = allowedFks.map((f) => `${f.table_name}.${f.column_name} -> ${f.ref_table}.${f.ref_column}`);

  return {
    text: `${lines.join('\n')}\n\nForeign keys:\n${fkLines.join('\n') || '(none)'}`,
    tables: new Map([...tables].map(([t, cols]) => [t, new Set(cols.map((c) => c.name))])),
    restricted,
    loadedAt: Date.now(),
    ttl: complete ? TTL_MS : SHORT_TTL_MS,
  };
}

export function loadSchema(env, { force = false } = {}) {
  if (!force && cache && Date.now() - cache.loadedAt < cache.ttl) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      cache = await loadFromDb(env);
      return cache;
    } catch (e) {
      if (cache && !String(e.message).includes('administrative role')) {
        console.warn('[chatbot] schema reload failed, keeping the previous map:', e.message);
        cache.loadedAt = Date.now(); // retry after the short TTL
        cache.ttl = SHORT_TTL_MS;
        return cache;
      }
      throw e;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}
