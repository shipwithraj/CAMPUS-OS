import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

/**
 * Raised when the database cannot be used at all (missing or malformed
 * configuration). `handler()` in `lib/http` turns this into an actionable
 * HTTP 503 JSON response instead of an anonymous 500.
 */
export class DatabaseConfigError extends Error {
  readonly hint?: string;

  constructor(message: string, hint?: string) {
    super(message);
    this.name = "DatabaseConfigError";
    this.hint = hint;
  }
}

export type DB = NodePgDatabase<Record<string, never>>;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __campusosDb?: DB;
};

/** The configured connection string, trimmed; `undefined` when unset or blank. */
export function getDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  return raw && raw.trim() ? raw.trim() : undefined;
}

/** Redacts the password so connection details can be logged safely. */
export function describeDatabaseUrl(url: string | undefined = getDatabaseUrl()): string {
  if (!url) return "(DATABASE_URL is not set)";
  try {
    const parsed = new URL(url);
    if (parsed.password) parsed.password = "***";
    return parsed.toString();
  } catch {
    return "(DATABASE_URL is not a parseable URL)";
  }
}

/**
 * Optional TLS override, mainly for managed Postgres (Supabase / Neon / RDS).
 * Left undefined by default so `pg-connection-string` keeps deriving the mode
 * from `sslmode=` in the URL — local development is unaffected.
 */
function sslConfig(): undefined | false | { rejectUnauthorized: boolean } {
  switch (process.env.DATABASE_SSL?.trim().toLowerCase()) {
    case "disable":
    case "false":
    case "off":
      return false;
    case "require":
    case "true":
    case "on":
      return { rejectUnauthorized: true };
    case "no-verify":
      return { rejectUnauthorized: false };
    default:
      return undefined;
  }
}

/**
 * Validates DATABASE_URL up front so the common mistakes produce a message
 * that names the actual problem instead of a driver-level stack trace.
 */
function assertValidUrl(url: string | undefined): string {
  const fix = "Copy .env.example to .env (run.sh / run.bat do this for you) and set DATABASE_URL.";

  if (!url) {
    throw new DatabaseConfigError("DATABASE_URL is not set.", fix);
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new DatabaseConfigError(
      "DATABASE_URL is not a valid connection string.",
      "Expected postgresql://USER:PASSWORD@HOST:PORT/DATABASE — for example postgresql://postgres:postgres@127.0.0.1:5432/app_db",
    );
  }

  if (!/^postgres(ql)?:$/.test(parsed.protocol)) {
    throw new DatabaseConfigError(
      `DATABASE_URL must use the postgresql:// scheme (it uses "${parsed.protocol}//").`,
      "Example: postgresql://postgres:postgres@127.0.0.1:5432/app_db",
    );
  }

  if (!parsed.pathname || parsed.pathname === "/") {
    throw new DatabaseConfigError(
      "DATABASE_URL does not name a database.",
      "Append the database name, e.g. postgresql://postgres:postgres@127.0.0.1:5432/app_db",
    );
  }

  return url;
}

function createDb(): DB {
  const url = assertValidUrl(getDatabaseUrl());

  const pool =
    globalForDb.__arenaNextJsPostgresqlPool ??
    new Pool({
      connectionString: url,
      max: 10,
      idleTimeoutMillis: 30_000,
      // Fail fast with a clear message instead of hanging when the host is wrong.
      connectionTimeoutMillis: 10_000,
      ssl: sslConfig(),
    });

  // Without a listener, an error on an idle client is re-emitted as an
  // unhandled 'error' event and terminates the whole Node process.
  pool.on("error", (error) => console.error("[db] idle client error:", error.message));

  globalForDb.__arenaNextJsPostgresqlPool = pool;
  return drizzle(pool);
}

/** Creates (once) and returns the Drizzle client. Throws DatabaseConfigError when unusable. */
function getDb(): DB {
  if (!globalForDb.__campusosDb) globalForDb.__campusosDb = createDb();
  return globalForDb.__campusosDb;
}

/**
 * Lazily initialised Drizzle client.
 *
 * Initialisation is deferred to the first query on purpose. Previously this
 * module threw during evaluation, and because `instrumentation.ts` imports it,
 * a single missing environment variable failed the Next.js instrumentation
 * hook and returned HTTP 500 for *every* route — including static pages.
 * Deferring it means the server always starts, `/api/health` can explain what
 * is wrong, and only genuine database queries fail (with a clear 503).
 */
export const db: DB = new Proxy({} as DB, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real as object, prop);
    return typeof value === "function" ? value.bind(real) : value;
  },
  has(_target, prop) {
    return Reflect.has(getDb() as object, prop);
  },
});

/** The underlying pool, created on demand. */
export function getPool(): Pool {
  getDb();
  return globalForDb.__arenaNextJsPostgresqlPool as Pool;
}

export { getDb };
