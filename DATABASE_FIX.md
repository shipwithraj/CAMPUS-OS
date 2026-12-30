# DATABASE_FIX.md — database integration audit & repair

Every finding below was reproduced by running the project against a real PostgreSQL 17 server
(not by reading code alone). Each fix was re-tested after the change.

## Root causes found

### 1. No `.env` was shipped, and a missing `DATABASE_URL` killed the whole server
`.gitignore` excludes `.env`, so the delivered archive contained only `.env.example`.
`src/db/index.ts` threw during **module evaluation** when `DATABASE_URL` was unset, and because
`src/instrumentation.ts` imports the database module, the throw failed the Next.js instrumentation
hook. Result: `Failed to prepare server … DATABASE_URL is required`, and **HTTP 500 on every route —
static pages included**.

### 2. `drizzle.config.json` hardcoded a connection string, so migrations hit the wrong database
The config pinned `postgresql://postgres:postgres@127.0.0.1:5432/app_db`, and a `.json` config cannot
read environment variables. Proven: with `DATABASE_URL` pointing at `intended_db`,
`npx drizzle-kit push` printed `[✓] Changes applied` but created all 9 tables in `app_db` —
`intended_db` stayed empty. The running app then failed every query with
`42P01 relation "events" does not exist`. **This is the mechanical cause of "the database is not
linked/connected properly".**

### 3. Boot swallowed the real error behind a misleading message
`boot()` caught everything and printed `[boot] skipped (schema not ready?)`, and instrumentation used
`void boot()` (fire-and-forget), so the server still announced `✓ Ready`. A dead database was
indistinguishable from a healthy start.

### 4. `/api/health` was a false positive
It only ran `select 1`, so it returned `200 {"ok":true}` while all nine application tables were
missing. The standard "is the DB connected?" check gave a green light on a completely broken install.

### 5. Security — session tokens could be forged
`const SECRET = process.env.JWT_SECRET || "campusos-local-dev-secret"` signed HS256 session tokens
with a **publicly known constant** whenever `JWT_SECRET` was unset, and `.env.example` shipped
`change-me-to-a-long-random-string` which `run.sh` copied verbatim. Verified: a token forged with that
constant was accepted as `role: "admin"` by the original code, and is rejected (401) by the fixed code.

## Changes made

| File | Change |
|---|---|
| `src/db/index.ts` | Database client is created **lazily** via a Proxy instead of throwing at import, so a bad `DATABASE_URL` can no longer take down the server. Validates the URL and reports the specific problem. Adds a pool `error` listener (an unhandled idle-client error previously terminated the process) and connection timeouts. Adds optional `DATABASE_SSL` for managed Postgres. |
| `src/lib/http.ts` | Translates `DatabaseConfigError` and Postgres error codes (42P01, 3D000, 28P01, 57P03, ECONNREFUSED…) into actionable JSON instead of an anonymous 500. |
| `src/app/api/health/route.ts` | Now verifies connectivity **and** that all 9 required tables exist; returns 503 with `missingTables` and a fix hint. |
| `src/lib/auth.ts` | Removed the hardcoded secret fallback. A missing/short/placeholder `JWT_SECRET` now produces a random per-process key plus a loud, actionable warning — never a guessable constant. |
| `src/instrumentation.ts` | Wraps boot in try/catch and awaits it, so startup failures are reported instead of crashing every route. |
| `src/services/boot.ts` | Distinguishes "cannot reach", "schema incomplete" (lists the missing tables) and "empty → seed", each with the exact remedy. |
| `drizzle.config.json` → `drizzle.config.ts` | Reads `DATABASE_URL` from the environment. Migrations and the app now target the same database. |
| `scripts/db-push.mjs` (new) | Prints the target database, refuses `--force` on a populated database, and gives targeted errors. |
| `scripts/db-verify.mjs` (new) | Proves connectivity, all 9 tables, key columns, and a rolled-back write/read round-trip. |
| `run.sh`, `run.bat` | Create `.env` **and generate a real `JWT_SECRET`** when blank; use `npm run db:push`; run `db:verify` and abort with guidance if the schema is wrong. |
| `.env`, `.env.example` | `.env` is now shipped with working local defaults so the project runs on extract; `.env.example` documents every variable and how to generate a secret. |
| `package.json` | Added `db:push`, `db:verify`, `db:generate`, `db:studio`, `seed`, `smoke` scripts. |
| `drizzle/` | Versioned SQL migration generated from the schema. |

No table, column, relationship or index was removed or renamed. The schema in `src/db/schema.ts`
is unchanged, so existing data is untouched.

## Verification performed

| Check | Result |
|---|---|
| Fresh empty database → `npm run db:verify` | correctly FAILS and tells you to run `db:push` |
| `npm run db:push` → `npm run db:verify` | PASS (9 tables, 10 columns, write/read round-trip) |
| `npm run db:push` with `.env` pointing at another database | tables now land in **that** database (previously the hardcoded one) |
| `npm run build` | success |
| `npm run typecheck` | clean |
| `npm run lint` | 12 pre-existing problems in UI files, identical to the original archive — no new issues |
| `npm run smoke` | **23/23 pass**, including independent `pg` cross-checks of API values against SQL aggregates |
| Independent CRUD harness (API + separate `pg` connection) | **19/19 pass** — create/read/update, unique-constraint enforcement, cascade delete, transaction consistency, 422/401/403/404 handling |
| Persistence across restart | row counts identical, probe row retained its updated value, no unwanted re-seed |
| All 33 routes | HTTP 200 |
| Missing `.env` | server starts, pages render 200, DB routes return 503 with an actionable message (previously: everything 500) |
| Reachable but schemaless database | `/api/health` → 503 listing the missing tables (previously: `200 {"ok":true}`) |
| Forged admin token using the old hardcoded secret | accepted by the original code, **401** from the fixed code |
| Secret scan of the client bundle | no `JWT_SECRET`, no database credentials present |
