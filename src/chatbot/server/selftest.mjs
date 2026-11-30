// Offline self-test of the SQL guard (no database, no API key):  npm run test:chatbot
import assert from 'node:assert/strict';
import { validateSql } from './sqlGuard.js';

const cols = (...c) => new Set(c);
const schema = {
  tables: new Map([
    ['users', cols('id', 'user_name', 'role', 'department', 'designation', 'employee_id')],
    ['employee', cols('id', 'name')],
    ['dispatch_do_master', cols('id', 'do_no', 'do_party_name', 'total_do_qty')],
    ['dispatch_do_allotment', cols('id', 'do_id', 'receiver_party_name', 'order_qty')],
    ['dispatch_truck_entries', cols('id', 'do_id', 'party_id', 'net_wt', 'dispatch_date', 'done')],
    ['coal_offer_letters', cols('id', 'offer_date')],
    ['checklist', cols('task_id', 'name', 'submission_date', 'task_description')],
  ]),
};

let passed = 0;
const allowed = (name, sql) => {
  try {
    const r = validateSql(sql, schema);
    assert.equal(r.ok, true, `${name}: should be allowed but got: ${r.error}`);
    passed++; console.log('ok   allow ', name);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
};
const blocked = (name, sql, mustMention) => {
  try {
    const r = validateSql(sql, schema);
    assert.equal(r.ok, false, `${name}: should be BLOCKED`);
    if (mustMention) assert.match(r.error, mustMention, `${name}: wrong reason: ${r.error}`);
    passed++; console.log('ok   block ', name);
  } catch (e) { console.log('FAIL', e.message); process.exitCode = 1; }
};

// ---- legitimate queries
allowed('pending DO', `select m.do_no, a.order_qty - coalesce(sum(e.net_wt),0) as pending_qty from dispatch_do_allotment a join dispatch_do_master m on m.id = a.do_id left join dispatch_truck_entries e on e.party_id = a.id where a.receiver_party_name ilike '%bhole%' group by m.do_no, a.order_qty, a.id having a.order_qty - coalesce(sum(e.net_wt),0) > 0 order by pending_qty desc`);
allowed('today dispatch', `select count(*) as n, count(*) filter (where done) as d, coalesce(sum(net_wt),0) from dispatch_truck_entries where dispatch_date = current_date`);
allowed('last month', `select count(*) from coal_offer_letters where offer_date >= date_trunc('month', current_date) - interval '1 month' and offer_date < date_trunc('month', current_date)`);
allowed('my checklist', `select task_id, task_description from checklist where name ilike '%rahul%' and submission_date is null order by task_id desc limit 50`);
allowed('count(*) on users is fine', `select count(*) from users`);
allowed('safe users columns', `select user_name, role, department from users where department ilike '%hr%'`);
allowed('cte + window', `with t as (select do_id, net_wt from dispatch_truck_entries) select do_id, sum(net_wt) over (partition by do_id) from t`);
allowed('union', `select do_no from dispatch_do_master union all select do_no from dispatch_do_master`);
allowed('subquery', `select do_no from dispatch_do_master where id in (select do_id from dispatch_truck_entries)`);
allowed('select * on a safe table', `select * from dispatch_do_master limit 10`);
allowed('comments are harmless', `/* hi */ select 1 -- ok`);

// ---- anything that writes
blocked('delete', `delete from users`, /read-only/i);
blocked('update', `update users set role = 'admin'`, /read-only/i);
blocked('insert', `insert into users(user_name) values ('x')`, /read-only/i);
blocked('drop', `drop table users`, /read-only/i);
blocked('truncate', `truncate users`, /read-only|parse/i);
blocked('create', `create table x(a int)`, /read-only|parse/i);
blocked('alter', `alter table users add column z int`, /read-only|parse/i);
blocked('grant', `grant all on users to public`, /read-only|parse/i);
blocked('two statements', `select 1; delete from users`, /exactly one/i);
blocked('trailing delete after comment', `select 1 /* x */; /* y */ delete from users`, /exactly one/i);
blocked('cte that deletes', `with d as (delete from users returning id) select * from d`, /read-only/i);
blocked('select into', `select id into backup from users`, /parse/i);
blocked('for update', `select id from dispatch_do_master for update`, /lock/i);
blocked('copy', `copy users to stdout`, /read-only|parse/i);
blocked('call / do', `do $$ begin delete from users; end $$`, /read-only|parse/i);
blocked('set role', `set role postgres`, /read-only|parse/i);
blocked('empty', ``, /empty/i);

// ---- dangerous functions and other schemas
blocked('pg_sleep', `select pg_sleep(10)`, /not allowed/i);
blocked('pg_read_file', `select pg_read_file('/etc/passwd')`, /not allowed/i);
blocked('lo_import', `select lo_import('/etc/passwd')`, /not allowed/i);
blocked('dblink', `select * from dblink('host=x', 'select 1') as t(a int)`, /not allowed|parse/i);
blocked('dblink (scalar form)', `select dblink_exec('host=x', 'delete from users')`, /not allowed/i);
blocked('set_config', `select set_config('role','postgres',false)`, /not allowed/i);
blocked('current_setting', `select current_setting('app.secret')`, /not allowed/i);
blocked('nextval', `select nextval('x')`, /not allowed/i);
blocked('pg_ prefix', `select pg_ls_dir('.')`, /not allowed/i);
blocked('schema-qualified fn', `select pg_catalog.pg_sleep(1)`, /not allowed|schema-qualified/i);
blocked('information_schema', `select * from information_schema.columns`, /public schema/i);
blocked('pg_catalog', `select * from pg_catalog.pg_tables`, /public schema/i);
blocked('auth schema', `select * from auth.users`, /public schema/i);
blocked('unknown table', `select * from some_other_table`, /unknown table/i);
blocked('pg_roles unqualified', `select * from pg_roles`, /unknown table/i);

// ---- sensitive data
blocked('password column', `select user_name, password from users`, /password/);
blocked('password via alias', `select u.password from users u`, /password/);
blocked('password in subquery', `select x.p from (select password as p from users) x`, /password/);
blocked('quoted password', `select "password" from users`, /password/);
blocked('aadhar', `select aadhar_no from users`, /aadhar_no/);
blocked('salary column', `select base_salary from users`, /base_salary/);
blocked('where on password', `select user_name from users where password = 'x'`, /password/);
blocked('blocked table', `select * from salary_structures`, /not available/i);
blocked('blocked table (public.)', `select 1 from public.processed_payroll`, /not available/i);
blocked('blocked vault', `select * from vault_documents`, /not available/i);
blocked('select * on users', `select * from users`, /select \*/);
blocked('alias.* on users', `select u.* from users u`, /select \*/);
blocked('whole-row to_jsonb', `select to_jsonb(u) from users u`, /whole-row/i);
blocked('whole-row row_to_json', `select row_to_json(users) from users`, /whole-row/i);
blocked('employee salary', `select salary from employee`, /salary/);

// ---- bypasses found by the red-team review (all must stay blocked)
blocked('CTE hides a blocked table', `with salary_structures as (select * from salary_structures) select * from salary_structures`, /not available|table name/i);
blocked('CTE named like users', `with users as (select * from users) select * from users`, /table name/i);
blocked('CTE forward reference', `with a as (select * from vault_documents), vault_documents as (select 1) select * from a`, /not available|table name/i);
blocked('to_jsonb(u.*)', `select to_jsonb(u.*) from users u`, /select *|t.*/);
blocked('row_to_json(users.*)', `select row_to_json(users.*) from users`, /not allowed|t.*/);
blocked('json_agg(u.*)', `select json_agg(u.*) from users u`, /t.*/);
blocked('oracle on whole row', `select count(*) from users where to_jsonb(users.*)::text like '%secret%'`, /t.*|not allowed/);
blocked('count(u.*) is a whole row too', `select count(u.*) from users u`, /t.*/);
blocked('column alias list renames columns', `select c5 from users as t(c1,c2,c3,c4,c5,c6,c7,c8,c9,c10)`, /alias lists/i);
blocked('JOIN USING (password)', `select count(*) from users a join (select 'x' as password) b using (password)`, /password/);
blocked('alias reused in a subquery', `select to_jsonb(u) from users u where exists (select 1 from dispatch_do_master u)`, /whole-row/i);
blocked('ts_stat runs SQL text', `select * from ts_stat('select to_tsvector(password) from users')`, /not allowed/i);
blocked('ts_rewrite runs SQL text', `select ts_rewrite('a'::tsquery, 'select null::tsquery, null::tsquery from salary_structures')`, /not allowed/i);
blocked('lowrite (not lo_ prefixed)', `select lowrite(1, 'x')`, /not allowed/i);
blocked('current_query()', `select current_query()`, /not allowed/i);
blocked('to_regclass', `select to_regclass('users')`, /not allowed/i);
blocked('setseed', `select setseed(0.5)`, /not allowed/i);
blocked('repeat (memory DoS)', `select repeat('x', 1000000000)`, /not allowed/i);
blocked('app function (secure_login)', `select secure_login('a','b')`, /not allowed/i);
blocked('= ANY(array)', `select do_no from dispatch_do_master where id = any(array[1,2])`, /ANY/);
blocked('> ALL(subquery)', `select do_no from dispatch_do_master where id > all(select do_id from dispatch_truck_entries)`, /ANY|ALL/);
blocked('UNION with ORDER BY / LIMIT', `select do_no from dispatch_do_master union select do_no from dispatch_do_master order by do_no limit 5`, /subquery/i);
blocked("interval '1' day (unit becomes an alias)", `select current_date - interval '1' day`, /unit inside the quotes/i);
blocked('jsonb accessor named like a secret', `select visible_specs->'password' from coal_offer_letters`, /password/);

// ---- ...and the harmless look-alikes must keep working
allowed('substring(... from ... for ...) is not a lock', `select substring(do_no from 1 for 2) from dispatch_do_master`);
allowed('UNION inside a subquery, ordered outside', `select * from (select do_no from dispatch_do_master union select do_no from dispatch_do_master) t order by do_no limit 5`);
allowed("interval '1 month'", `select date_trunc('month', current_date) - interval '1 month'`);
allowed('extract / count distinct / filter', `select extract(year from offer_date) as y, count(distinct id) as n, count(*) filter (where id > 1) as m from coal_offer_letters group by 1`);
allowed('IN subquery instead of ANY', `select do_no from dispatch_do_master where id in (select do_id from dispatch_truck_entries)`);
allowed('window function', `select do_id, row_number() over (partition by do_id order by dispatch_date) from dispatch_truck_entries`);

// ---- tables that lose a column at load time (schema.restricted) are protected the same way
{
  const restrictedSchema = { tables: new Map([['checklist', cols('task_id', 'name')]]), restricted: new Set(['checklist']) };
  const r = validateSql('select * from checklist', restrictedSchema);
  assert.equal(r.ok, false); assert.match(r.error, /select */);
  const r2 = validateSql('select task_id, name from checklist', restrictedSchema);
  assert.equal(r2.ok, true);
  passed += 2; console.log('ok   block restricted table wildcard (dynamic), allow named columns');
}

// ---- what runs is what was checked: the returned SQL is re-rendered from the tree
{
  const r = validateSql(`select 1 /* injected */ ; `, schema);
  assert.equal(r.ok, true);
  assert.ok(!/injected/.test(r.sql), 'comments must not survive');
  passed++; console.log('ok   returned SQL is re-rendered (comments dropped)');
}

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
