# EXISTING.md — Phase 0 inspection

## (a) What was actually in the repo
The brief describes a React/Vite + Express + MongoDB codebase. The repo **actually** contained an empty **Next.js 16 (App Router) + PostgreSQL/Drizzle + Tailwind v4** template:
- `src/app/layout.tsx`, `src/app/page.tsx` (placeholder), `src/app/api/health/route.ts` (DB ping)
- `src/db/index.ts` (pg Pool + Drizzle client), `src/db/schema.ts` (empty)
- No models, routes, auth, sockets, cron, pages or seed data. The screenshots (Campus Events: zero stats, empty Registered/Notifications) match an empty database.

## (b) Broken / missing vs Section D
Everything in D1–D11 was missing: auth/RBAC, schema, seed data, recommendation engine, intelligence, QR attendance, certificates, gamification, notifications, real-time, cron, landing, and all role screens.

## (c) Architecture map (as built)
```
src/
  db/schema.ts            clubs, users, events, registrations, certificates, notifications, points_ledger, verification_requests, settings
  lib/                    auth (JWT HS256 + scrypt), http (envelope + handler), validate, bus (realtime pub/sub), taxonomy, nav (role routes), client (fetch wrapper)
  services/               recommendation, intelligence, analytics, points, certificate, notification, registration, ai (Groq), cron, seed, boot
  instrumentation.ts      boot(): auto-seed empty DB + start scheduler
  app/api/**              thin route handlers → services
  app/(app)/**            authenticated role screens inside AppShell
  app/{page,login,register,verify}  public screens
  components/ui           kit (Button, StatCard, ChartCard, StatusChip, ProgressBar, Skeleton, EmptyState, ErrorState, Tabs, Modal, Countdown, DataTable…)
  components/domain       EventCard, EventBanner, RecommendationCard, QRCard, CertificateFrame, Insights/AskAI, Charts, EventForm
```
- **Auth flow:** POST /api/auth/login → HS256 JWT in httpOnly cookie (`campus_token`) + returned in body (Bearer supported for scripts). `requireUser(req, roles)` loads the user each request (suspension enforced). Client `AuthProvider` calls /api/auth/me; any 401 broadcasts `campus:unauthorized` → AppShell redirects to /login.
- **Realtime events:** `registration:new {eventId, registered, capacity, clubId}`, `attendance:new {eventId, registered, attended, clubId}`, `notification` (user-scoped), `stats:refresh` (admin). Delivered over `/api/stream` (SSE).

## (d) Reuse list
- Reused: Drizzle client (`src/db`), health route, Tailwind pipeline, tsconfig path alias.
- Built once and reused everywhere: UI kit, `useApi`, `api()` wrapper, `eventStatsWithHealth()` (feeds discovery, club, admin, insights, recommendations, landing).
