import { NextResponse } from "next/server";
import { DatabaseConfigError } from "@/db";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function ok<T>(data: T, message = "OK", status = 200) {
  return NextResponse.json({ success: true, data, message }, { status });
}

export function fail(status: number, message: string, details?: unknown) {
  return NextResponse.json({ success: false, data: null, message, details }, { status });
}

type PgLikeError = { code?: string; errno?: string; message?: string };

/** PostgreSQL / node-postgres error codes worth translating into a human action. */
const PG_HINTS: Record<string, string> = {
  "3D000": "That database does not exist on the server. Create it, or fix the name in DATABASE_URL.",
  "28P01": "Database authentication failed. Check the user and password in DATABASE_URL.",
  "42P01": "The database schema is missing. Run `npm run db:push` to create the tables.",
  "42703": "A column the app needs is missing. Run `npm run db:push` to bring the schema up to date.",
  "57P03": "The database is still starting up. Retry in a few seconds.",
  "53300": "Too many database connections. Reduce pool size or close idle clients.",
};

/**
 * Turns a raw driver error into a message that names the actual problem.
 * Returns null when the error is not database-related.
 */
export function describeDatabaseError(error: unknown): { status: number; message: string } | null {
  if (error instanceof DatabaseConfigError) {
    return { status: 503, message: [error.message, error.hint].filter(Boolean).join(" ") };
  }

  const err = error as PgLikeError & { cause?: PgLikeError };
  const code = err?.code ?? err?.cause?.code ?? err?.errno;
  const detail = err?.cause?.message ?? err?.message ?? "";

  if (code === "ECONNREFUSED" || code === "ETIMEDOUT" || code === "ENOTFOUND" || code === "EHOSTUNREACH") {
    return {
      status: 503,
      message:
        "Cannot reach the database. Confirm PostgreSQL is running and that the host/port in DATABASE_URL are correct " +
        `(${detail.split("\n")[0] || code}).`,
    };
  }

  if (code === "ECONNRESET" || code === "EPIPE") {
    return { status: 503, message: "The database connection dropped. Please retry." };
  }

  if (code === "42P01" || code === "42703" || code === "3D000" || code === "28P01" || code === "57P03" || code === "53300") {
    return { status: 503, message: PG_HINTS[code] };
  }

  // Drizzle wraps the driver failure; the original code lives on `.cause`.
  const causeCode = (err?.cause as PgLikeError | undefined)?.code;
  if (causeCode && PG_HINTS[causeCode]) return { status: 503, message: PG_HINTS[causeCode] };

  return null;
}

/** Wraps a route handler with centralized error handling and the { success, data, message } envelope. */
export function handler<C>(fn: (req: Request, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (error) {
      if (error instanceof HttpError) return fail(error.status, error.message, error.details);

      const dbError = describeDatabaseError(error);
      if (dbError) {
        console.error("[api] database error:", dbError.message, error);
        return fail(dbError.status, dbError.message);
      }

      console.error("[api] unhandled error", error);
      return fail(500, "Something went wrong. Please try again.");
    }
  };
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
}

export function toInt(value: string | undefined | null, label = "id"): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `Invalid ${label}`);
  return n;
}
