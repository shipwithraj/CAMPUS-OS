# CampusOS — Smart Campus Event & Engagement Platform

Next.js 16 (App Router) · PostgreSQL + Drizzle ORM · Tailwind v4 · JWT auth · Server-Sent Events realtime · Groq AI · Resend · Cloudinary · in-process scheduler.

## Quick start (one command)
```bash
bash run.sh          # macOS / Linux
run.bat              # Windows (double click)
```
`run.sh` / `run.bat` everything khud karta hai: `.env` banata hai, Postgres start karta hai (Docker ho toh),
dependencies install karta hai, tables banata hai, schema verify karta hai, build karta hai aur
`http://localhost:3000` par chalu kar deta hai.
Docker ke bina bhi chalega — sirf Postgres chalu hona chahiye aur `.env` ka `DATABASE_URL` sahi hona chahiye.

## Setup (manual)
```bash
cp .env.example .env          # set DATABASE_URL (+ optional keys)
npm install
npm run db:push               # create the tables in the database named by DATABASE_URL
npm run db:verify             # prove connectivity + schema before starting
npm run build && npm start    # an empty DB auto-seeds on first boot (npm run dev for development)

npm run seed                  # optional: wipe & reseed (server must be running)
npm run smoke                 # end-to-end smoke test (exit 0 = all pass)
```

## Database configuration

`DATABASE_URL` is the single source of truth. The application **and** `drizzle-kit` both read it,
so migrations and queries always target the same database.

```bash
# .env
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
JWT_SECRET=<run: node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))">
```

| Command | What it does |
|---|---|
| `npm run db:push` | Creates/updates the schema in the database named by `DATABASE_URL`. Prints the target first. Uses `--force` only when the database is empty; otherwise it prompts before any destructive change. |
| `npm run db:verify` | Connects, checks all 9 tables and key columns exist, and does a write/read round-trip inside a rolled-back transaction. Exits non-zero when the schema is wrong. |
| `npm run db:generate` | Regenerates versioned SQL migrations into `drizzle/`. |
| `npm run db:studio` | Opens Drizzle Studio against `DATABASE_URL`. |

Optional flags:
- `DATABASE_SSL=disable | require | no-verify` — TLS for managed Postgres (Supabase/Neon/RDS).
  Omit it to let `sslmode=` in the URL decide. Local development needs nothing.

### Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `GET /api/health` → 503 `DATABASE_URL is not set` | No `.env` | `cp .env.example .env`, set `DATABASE_URL` |
| `GET /api/health` → 503 `missing N table(s)` | Schema absent from the configured database | `npm run db:push` |
| `The database schema is missing` (42P01) | Tables were created in a different database | Check `DATABASE_URL`, then `npm run db:push` |
| `Cannot reach the database` | Postgres not running / wrong host or port | Start Postgres, verify `DATABASE_URL` |
| `Database authentication failed` (28P01) | Wrong user/password | Fix the credentials in `DATABASE_URL` |

`GET /api/health` is authoritative: it verifies connectivity **and** that every required table exists,
and it returns 503 — not a false `{"ok":true}` — when either check fails.

## Demo credentials (also one-click buttons on /login)
| Role | Email | Password |
|---|---|---|
| Student (Aarav Shah, IT) | student@campusos.in | Student@123 |
| Club (Coding Club) | club@campusos.in | Club@123 |
| Admin | admin@campusos.in | Admin@123 |
Other seeded students use `Campus@123`; other clubs use `Club@123` (e.g. aiml@campusos.in).

## Demo script
1. /login → **Demo Student** → dashboard (attended, attendance %, points, rank) and AI picks at 85–95% with "Why this event?".
2. Open a recommendation → capacity bar and deadline countdown → **Register** → the QR pass appears (code `CE-XXXX-XXXX`).
3. Sign out → **Demo Club** → Event Manager → open that event → **QR scan** → enter the pass code → ✓ checked in. Re-scan shows "already checked in".
4. Back as the student: notification bell (+points), Certificates → **View & download** → public `/verify/certificate/CERT-2026-XXXXX` shows **VERIFIED** → Download PDF.
5. Leaderboard shows the points change. **Demo Admin** → live overview charts, AI Insights (🔥/🟢/🟡/🔴), Ask the AI: "Which events are at risk?"

## Architecture
See EXISTING.md (architecture map), DECISIONS.md (stack mapping and trade-offs), FINAL_REPORT.md,
and DATABASE_FIX.md (the database-integration audit and repairs).
