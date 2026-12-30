import { sql } from "drizzle-orm";
import { db, describeDatabaseUrl, getDatabaseUrl } from "@/db";
import { startCron } from "./cron";
import { seedDatabase } from "./seed";

/** Tables the application queries. Kept in sync with the health route. */
const REQUIRED_TABLES = [
  "clubs",
  "users",
  "events",
  "registrations",
  "certificates",
  "notifications",
  "points_ledger",
  "verification_requests",
  "settings",
];

/**
 * Startup tasks: verify the database, auto-seed an empty one, start the scheduler.
 *
 * Every failure path reports what is actually wrong and how to fix it. The
 * previous implementation swallowed everything into
 * `"[boot] skipped (schema not ready?)"`, which hid connection-refused, bad
 * credentials and missing-schema errors behind one misleading line.
 */
export async function boot() {
  const url = describeDatabaseUrl();

  if (!getDatabaseUrl()) {
    console.error(
      "[boot] DATABASE_URL is not set — the server will start, but every database-backed\n" +
        "[boot] request will return 503. Create .env from .env.example (run.sh does this)\n" +
        "[boot] and set DATABASE_URL, then restart.",
    );
    return;
  }

  try {
    await db.execute(sql`select 1`);
  } catch (error) {
    const cause = (error as { cause?: Error }).cause ?? (error as Error);
    console.error(
      `[boot] cannot reach PostgreSQL at ${url}\n` +
        `[boot]   ${cause.message.split("\n")[0]}\n` +
        "[boot]   Check that the server is running and that DATABASE_URL host/port/credentials are correct.\n" +
        "[boot]   The server will still start; database-backed requests will return 503.",
    );
    return;
  }

  try {
    const result = await db.execute<{ table_name: string }>(sql`
      select table_name from information_schema.tables where table_schema = 'public'
    `);
    const present = new Set(result.rows.map((r) => r.table_name));
    const missing = REQUIRED_TABLES.filter((t) => !present.has(t));

    if (missing.length > 0) {
      console.error(
        `[boot] ${url} is reachable but the schema is incomplete.\n` +
          `[boot]   missing tables: ${missing.join(", ")}\n` +
          "[boot]   Run `npm run db:push` to create them, then restart.",
      );
      return;
    }
  } catch (error) {
    console.error("[boot] could not inspect the schema:", (error as Error).message.split("\n")[0]);
    return;
  }

  try {
    const result = await db.execute(sql`select count(*)::int as n from users`);
    const n = Number((result.rows[0] as { n: number }).n);

    if (n === 0) {
      console.log("[boot] database is empty — seeding demo data");
      console.log("[boot] seeded", await seedDatabase());
    }
  } catch (error) {
    console.error("[boot] database check failed:", (error as Error).message.split("\n")[0]);
    return;
  }

  startCron();
}
