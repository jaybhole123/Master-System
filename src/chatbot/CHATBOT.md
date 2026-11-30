# Master AI Assistant (read-only data chatbot)

A floating chat box (bottom-right, in `AdminLayout` and `UserLayout`). The user asks anything about the business data in
English / Hindi / Hinglish; the answer comes from the live Supabase database.

```
question -> AI writes ONE SELECT from the live schema -> SQL guard -> READ ONLY transaction -> AI writes the answer
                                                                       (table is rendered from the real rows)
```

Nothing is hard-coded: no fixed queries, no intent list. The prompt (`server/prompts.js`) only holds a few teaching
examples and short business notes. New tables / columns are picked up automatically (schema is read from the database
every 10 minutes).

## Files
| File | Purpose |
|---|---|
| `ChatWidget.jsx` | floating chat UI (streaming answer, table, "SQL used") |
| `server/chatHandler.js` | `POST /api/chat`, streams Server-Sent Events; retries a failed query up to 2 times |
| `server/schemaContext.js` | builds the database map from the live DB (only what the DB role can see, minus `access.js`) |
| `server/sqlGuard.js` | parses the SQL, allows only SELECT, checks tables / functions / columns, re-renders the checked SQL |
| `server/functions.js` | the allowlist of SQL functions the AI may use (anything else is rejected) |
| `server/db.js` | runs the query in `BEGIN READ ONLY`, 8 s timeout, IST timezone, max 200 rows, always `ROLLBACK` |
| `server/access.js` | tables / columns that must never be shown (passwords, salary, bank, Aadhaar, payroll, vault) |
| `server/prompts.js` | the two prompts (SQL step, answer step) |
| `api/chat.js` | Vercel function (`vercel.json` gives it 60 s); in dev `vite.config.js` serves `/api/chat` |

## Read-only guardrails (every query goes through all of them)
1. **Database role (the real lock):** the server connects as `chatbot_readonly`, which has SELECT only, no write grants,
   no access to the sensitive tables / columns, `default_transaction_read_only = on`, `statement_timeout = 8s`.
2. **`sqlGuard.js`:** exactly one statement; only SELECT / UNION / WITH-SELECT; every table must be a known public table;
   only functions from the allowlist (`functions.js`); no `FOR UPDATE` / `SELECT INTO`; no blocked column anywhere in the query
   (also not through `select *` / `t.*`, aliases, column alias lists, `JOIN USING`, CTEs named like a table, or whole-row tricks like
   `to_jsonb(users)` / `to_jsonb(u.*)`). Rules are on the parsed tree, so a SQL that fails to parse is rejected but nothing relies on that.
   The SQL that runs is re-rendered from the checked tree, not the AI's raw text.
3. **`db.js`:** `BEGIN READ ONLY` + `ROLLBACK`, so even a guard bug cannot write.
4. **`access.js`:** the sensitive list is also hidden from the schema the AI sees.

5. **Admin roles are refused:** at start-up the server checks which role `SUPABASE_DB_URL` connects as and refuses `postgres`,
   superusers and roles that bypass RLS (set `CHAT_ALLOW_ADMIN_ROLE=true` on a developer machine only).

Test the guard (no database needed): `npm run test:chatbot` (91 checks: injections, a red-team bypass list, look-alikes that must keep working).

## Environment (server side only, NEVER `VITE_`-prefixed)
| Name | Meaning |
|---|---|
| `SUPABASE_DB_URL` | Postgres connection of the **`chatbot_readonly`** role (Supabase > Connect > Transaction pooler, port 6543). If the password has `@ # : / ?` it must be URL-encoded |
| `OPENAI_API_KEY` | OpenAI key |
| `CHAT_SQL_MODEL` | default `gpt-5.6-sol` (writes the SQL) |
| `CHAT_ANSWER_MODEL` | default `gpt-5.6-terra` (writes the answer) |
| `CHAT_SQL_EFFORT`, `CHAT_ANSWER_EFFORT` | default `low` (`reasoning_effort`; `minimal` is rejected by these models) |
| `CHAT_ALLOW_ADMIN_ROLE` | `true` only on a developer machine, to run with an admin database role |

Local: put them in `.env.local` (do not commit) and run `npm run dev`. Vercel: Project > Settings > Environment Variables, then redeploy.

## Checking the setup
`GET /api/chat` shows which environment variables exist (booleans only). `GET /api/chat?check=1` also tries the database login and the role and
says in plain words what is wrong (missing variable, wrong password, admin role, unreachable). When a question fails with a setup message in the chat box, this is where to look first.

## Database setup (once, by the DB owner)
```sql
create role chatbot_readonly login password '<letters-and-digits>';
grant usage on schema public to chatbot_readonly;
grant select on all tables in schema public to chatbot_readonly;
revoke select on public.users, public.processed_payroll, public.salary_structures, public.payroll_settings,
  public.vault_companies, public.vault_company_documents, public.vault_documents, public.vault_individuals from chatbot_readonly;
grant select (id, user_name, email_id, number, role, status, department, designation, employee_id, joining_date)
  on public.users to chatbot_readonly;
alter role chatbot_readonly set default_transaction_read_only = on;
alter role chatbot_readonly set statement_timeout = '8s';
-- RLS: tables with RLS on need a SELECT policy for this role, e.g.
create policy chatbot_read on public.coal_offer_letters for select to chatbot_readonly using (true);
```
Verify: `select count(*) from do_master` works; `create table x(a int)`, `insert ...` and `select password from users` must all FAIL.
When RLS is switched on for more tables later, add a SELECT policy for `chatbot_readonly` on each of them, otherwise answers come back empty.

## Known limits
- The rate limit (per IP and per name) lives in server memory, so on Vercel it is per instance. For a hard limit use Vercel Firewall / Upstash.
- The user's identity is not verified on the server (the app logs in through its own `users` table, no JWT). The widget sends the
  user's name so "mera pending task" works, but a caller can claim any name. Per-user data scoping needs a signed session token.
- Business words ("pending DO", "done") come from the notes and examples in `server/prompts.js`; adjust them with the client.
- Every question is logged to the server console (question, SQL, row count, time) as one JSON line.
