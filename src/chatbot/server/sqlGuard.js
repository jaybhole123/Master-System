import { parse, toSql } from 'pgsql-ast-parser';
import {
  ALL_BLOCKED_COLUMN_NAMES, BLOCKED_COLUMN_PATTERN, TABLES_WITH_BLOCKED_COLUMNS, isBlockedTable,
} from './access.js';
import { ALLOWED_FUNCTION_SET } from './functions.js';

// Static check of AI-written SQL before it gets anywhere near the database.
//
//   parse (fail closed)  ->  exactly one statement, and it is a SELECT / UNION / WITH ... SELECT
//                        ->  every node of the tree is inspected: tables, functions, columns, wildcards, locking clauses
//                        ->  the SQL that is returned is re-rendered from the validated tree, so what runs is what was checked
//
// This is the second lock. The first is the chatbot_readonly role (no write grants, no sensitive columns) and every query also
// runs in a READ ONLY transaction (db.js). The guard never relies on a parse error to block something: rules are on the tree.

const MAX_SQL_LENGTH = 6000;
const SELECT_TYPES = new Set(['select', 'union', 'union all']);
const INTERVAL_UNIT = /^(year|month|week|day|hour|minute|second)s?$/i;

// Statement kinds that must never appear anywhere in the tree
const WRITE_NODE = /^(insert|update|delete|truncate|create |drop |alter |grant|revoke|copy|do$|set$|show$|begin|commit|rollback|prepare|execute|declare|listen|notify|comment|vacuum|analyze|refresh|lock|raise|start )/i;

const fail = (error) => ({ ok: false, error });

// tables that have at least one column the chatbot may not show: wildcards / whole-row references are refused on them
const riskyTables = (schema) => new Set([...TABLES_WITH_BLOCKED_COLUMNS, ...(schema.restricted || [])]);

const isBlockedName = (name) => ALL_BLOCKED_COLUMN_NAMES.has(name) || BLOCKED_COLUMN_PATTERN.test(name);

const containsIntervalCast = (node) => {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'cast' && node.to?.name === 'interval') return true;
  return Object.values(node).some((v) => (Array.isArray(v) ? v.some(containsIntervalCast) : containsIntervalCast(v)));
};

export function validateSql(rawSql, schema) {
  const sql = String(rawSql || '').trim();
  if (!sql) return fail('The query is empty.');
  if (sql.length > MAX_SQL_LENGTH) return fail('The query is too long. Write a simpler one.');
  if (sql.includes('\u0000')) return fail('The query contains invalid characters.');

  let statements;
  try {
    statements = parse(sql);
  } catch (e) {
    return fail(`The query could not be parsed (${String(e.message).split('\n')[0]}). Use plain PostgreSQL SELECT syntax.`);
  }
  if (statements.length !== 1) return fail('Exactly one SELECT statement is allowed.');

  const root = statements[0];
  const risky = riskyTables(schema);
  const cteNames = new Set();
  const topError = checkTopLevel(root, cteNames, schema, risky);
  if (topError) return fail(topError);

  const tablesUsed = new Set();
  const problems = [];
  const aliasToTables = new Map();   // alias or table name -> every real table that name can stand for
  const bareRefs = [];               // column references written without a table prefix
  let wildcard = false;

  const walk = (node, callName) => {
    if (Array.isArray(node)) { node.forEach((n) => walk(n, callName)); return; }
    if (!node || typeof node !== 'object') return;

    if (node.type === 'select' && node.for) problems.push('Locking clauses (FOR UPDATE / FOR SHARE) are not allowed.');
    if (node.type === 'select' && node.into) problems.push('SELECT INTO is not allowed.');
    if (typeof node.type === 'string' && WRITE_NODE.test(node.type)) problems.push('Only read-only SELECT queries are allowed.');

    // ORDER BY / LIMIT directly on a UNION branch is re-rendered with a different meaning: ask for the subquery form
    if ((node.type === 'union' || node.type === 'union all')) {
      [node.left, node.right].forEach((branch) => {
        if (branch && (branch.orderBy || branch.limit || branch.offset)) problems.push('Put a UNION in a subquery before ordering or limiting it: select * from (... union ...) t order by ... limit ...');
      });
    }

    // interval '1' day is read by the parser as '1'::interval with a column alias named "day"
    if (node.alias && typeof node.alias.name === 'string' && INTERVAL_UNIT.test(node.alias.name) && node.expr && containsIntervalCast(node.expr)) {
      problems.push(`Write the interval with its unit inside the quotes: interval '1 ${node.alias.name.toLowerCase().replace(/s$/, '')}'.`);
    }

    if (node.type === 'table' && node.name && typeof node.name.name === 'string') {
      const { name, schema: schemaName, alias, columnNames } = node.name;
      if (!(schemaName === undefined && cteNames.has(name))) {
        if (schemaName !== undefined && schemaName !== 'public') problems.push(`Only tables of the public schema can be queried (found "${schemaName}.${name}").`);
        else if (isBlockedTable(name)) problems.push(`The table "${name}" is not available through the chatbot.`);
        else if (!schema.tables.has(name)) problems.push(`Unknown table "${name}". Use only the tables listed in the database map.`);
        tablesUsed.add(name);
        for (const key of new Set([alias || name, name])) {
          if (!aliasToTables.has(key)) aliasToTables.set(key, new Set());
          aliasToTables.get(key).add(name);
        }
      }
      // t(a, b, c) would rename the real columns behind the guard's back
      if (columnNames && columnNames.length) problems.push('Column alias lists on a table (t(a, b, c)) are not allowed. Name the columns in the SELECT.');
    }

    // JOIN ... USING (col): the column names are plain objects, not refs
    if (node.join && Array.isArray(node.join.using)) {
      node.join.using.forEach((u) => { if (u && typeof u.name === 'string' && isBlockedName(u.name)) problems.push(`The column "${u.name}" is not available through the chatbot.`); });
    }

    if (node.type === 'call' && node.function) {
      const fn = String(node.function.name || '');
      if (node.function.schema !== undefined) problems.push(`Schema-qualified function "${node.function.schema}.${fn}" is not allowed.`);
      else if (/^(any|all|some)$/i.test(fn)) problems.push(`ANY / ALL are not supported: use IN (...) or EXISTS (...) instead.`);
      else if (!ALLOWED_FUNCTION_SET.has(fn.toLowerCase())) problems.push(`The function "${fn}" is not allowed. Use only basic SQL functions (count, sum, avg, min, max, coalesce, date_trunc, to_char, lower, upper, ...).`);
    }

    if (node.type === 'member' && typeof node.member === 'string' && isBlockedName(node.member)) {
      problems.push(`The field "${node.member}" is not available through the chatbot.`);
    }

    if (node.type === 'ref' && typeof node.name === 'string') {
      if (node.name === '*') {
        // only a bare count(*) is a plain row count; t.*, * and f(t.*) are whole-row reads
        if (!(callName === 'count' && !node.table)) wildcard = true;
      } else {
        if (!node.table) bareRefs.push(node.name);
        if (isBlockedName(node.name)) problems.push(`The column "${node.name}" is not available through the chatbot.`);
      }
    }

    const thisCall = node.type === 'call' && node.function ? String(node.function.name || '').toLowerCase() : null;
    for (const [key, value] of Object.entries(node)) {
      if (value && typeof value === 'object') walk(value, key === 'args' && thisCall ? thisCall : null);
    }
  };
  walk(root, null);

  // a bare table name / alias used as a value is a whole-row reference (to_jsonb(u), row_to_json(users)): it carries every column
  bareRefs.forEach((name) => {
    const tables = aliasToTables.get(name);
    if (tables) {
      const hit = [...tables].find((t) => risky.has(t));
      if (hit) problems.push(`Whole-row references to "${hit}" are not allowed: name the columns you need.`);
    }
  });

  if (wildcard) {
    const hit = [...tablesUsed].filter((t) => risky.has(t));
    if (hit.length) problems.push(`"select *" / "t.*" is not allowed on ${hit.join(', ')}: list the columns you need.`);
  }

  if (problems.length) return fail([...new Set(problems)].join(' '));

  let safeSql;
  try {
    safeSql = toSql.statement(root);
  } catch {
    return fail('The query uses syntax that cannot be checked safely. Write a simpler one.');
  }
  return { ok: true, sql: safeSql, tables: [...tablesUsed] };
}

// The statement must be a pure read: SELECT, UNION or WITH whose CTEs and body are reads.
// A CTE may not reuse the name of a real table: inside a WITH body that name still means the real table, which would let
// "with users as (select * from users) select * from users" hide a restricted table from the checks.
function checkTopLevel(stmt, cteNames, schema, risky) {
  if (!stmt || typeof stmt.type !== 'string') return 'Unsupported statement.';
  if (SELECT_TYPES.has(stmt.type)) return null;
  if (stmt.type === 'with') {
    for (const bind of stmt.bind || []) {
      if (!bind.statement || !SELECT_TYPES.has(bind.statement.type)) return 'Only read-only SELECT queries are allowed (a WITH clause may not change data).';
      const name = bind.alias?.name;
      if (!name) return 'Unsupported WITH clause.';
      if (schema.tables.has(name) || isBlockedTable(name) || risky.has(name)) return `The WITH name "${name}" is also a table name. Choose a different name for it.`;
      cteNames.add(name);
    }
    return SELECT_TYPES.has(stmt.in?.type) ? null : 'Only read-only SELECT queries are allowed.';
  }
  return 'Only read-only SELECT queries are allowed.';
}
