import "dotenv/config";
import { defineConfig } from "drizzle-kit";

/**
 * Drizzle Kit configuration.
 *
 * This replaces `drizzle.config.json`, which hardcoded
 * `postgresql://postgres:postgres@127.0.0.1:5432/app_db`. A JSON config cannot
 * read environment variables, so `drizzle-kit push` always migrated that one
 * hardcoded database while the application queried whatever `DATABASE_URL`
 * named. The push reported success and the tables landed in the wrong place,
 * leaving the running app with `relation "..." does not exist` (42P01).
 *
 * Migrations now target exactly the same database as the app.
 */
const url = process.env.DATABASE_URL?.trim();

if (!url) {
  throw new Error(
    "DATABASE_URL is not set, so drizzle-kit does not know which database to migrate.\n" +
      "Create .env from .env.example and set DATABASE_URL " +
      "(for example postgresql://postgres:postgres@127.0.0.1:5432/app_db).",
  );
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
