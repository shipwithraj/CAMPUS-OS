import { sql } from "drizzle-orm";
import { db, describeDatabaseUrl, getDatabaseUrl } from "@/db";

export const dynamic = "force-dynamic";

/** Every table `src/db/schema.ts` defines. The app cannot work without these. */
export const REQUIRED_TABLES = [
  "clubs",
  "users",
  "events",
  "registrations",
  "certificates",
  "notifications",
  "points_ledger",
  "verification_requests",
  "settings",
] as const;

export type HealthReport = {
  ok: boolean;
  configured: boolean;
  reachable: boolean;
  schemaReady: boolean;
  database: string;
  missingTables: string[];
  latencyMs: number | null;
  error?: string;
  hint?: string;
};

/**
 * Real health check.
 *
 * The previous version only ran `select 1`, which reports `{"ok":true}` even
 * when none of the nine application tables exist — a false positive that made
 * a broken database look connected. This checks connectivity *and* that the
 * schema the app queries is actually present.
 */
export async function GET() {
  const startedAt = Date.now();
  const database = describeDatabaseUrl();

  const report: HealthReport = {
    ok: false,
    configured: Boolean(getDatabaseUrl()),
    reachable: false,
    schemaReady: false,
    database,
    missingTables: [],
    latencyMs: null,
  };

  if (!report.configured) {
    report.error = "DATABASE_URL is not set.";
    report.hint = "Copy .env.example to .env and set DATABASE_URL, then restart the server.";
    return Response.json(report, { status: 503 });
  }

  try {
    await db.execute(sql`select 1`);
    report.reachable = true;
    report.latencyMs = Date.now() - startedAt;
  } catch (error) {
    const cause = (error as { cause?: Error }).cause ?? (error as Error);
    report.error = `Cannot reach the database: ${cause.message.split("\n")[0]}`;
    report.hint = "Confirm PostgreSQL is running and that DATABASE_URL host/port/credentials are correct.";
    return Response.json(report, { status: 503 });
  }

  try {
    const result = await db.execute<{ table_name: string }>(sql`
      select table_name
      from information_schema.tables
      where table_schema = 'public'
    `);
    const present = new Set(result.rows.map((r) => r.table_name));
    report.missingTables = REQUIRED_TABLES.filter((t) => !present.has(t));
    report.schemaReady = report.missingTables.length === 0;
  } catch (error) {
    report.error = `Connected, but the schema could not be inspected: ${(error as Error).message.split("\n")[0]}`;
    return Response.json(report, { status: 503 });
  }

  if (!report.schemaReady) {
    report.error = `Database is reachable but missing ${report.missingTables.length} table(s).`;
    report.hint = "Run `npm run db:push` to create the tables in the database named by DATABASE_URL.";
    return Response.json(report, { status: 503 });
  }

  report.ok = true;
  report.latencyMs = Date.now() - startedAt;
  return Response.json(report, { status: 200 });
}
