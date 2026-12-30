#!/usr/bin/env node
// Creates/updates the schema in the database named by DATABASE_URL.
//
// It replaces a bare `drizzle-kit push --force` for two reasons:
//   1. It prints which database is about to change, so a mis-set DATABASE_URL
//      is obvious before anything is written.
//   2. `--force` silently auto-accepts data-loss statements. On an empty
//      database that is harmless, so it is used for the zero-table first run.
//      On a database that already has tables, drizzle-kit is run without
//      `--force` so a human confirms anything destructive.
//
// Usage: node scripts/db-push.mjs
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import pg from "pg";

function loadEnvFile() {
  if (process.env.DATABASE_URL || !fs.existsSync(".env")) return;
  for (const line of fs.readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadEnvFile();

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("FAIL  DATABASE_URL is not set (checked the environment and .env).");
  console.error("      Copy .env.example to .env, then run this again.");
  process.exit(1);
}

const redact = (value) => {
  try {
    const u = new URL(value);
    if (u.password) u.password = "***";
    return u.toString();
  } catch {
    return "(unparseable)";
  }
};

console.log(`Target database: ${redact(url)}`);

let tableCount = null;
let databaseExists = true;

const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
try {
  await client.connect();
  const { rows } = await client.query(
    "select count(*)::int as n from information_schema.tables where table_schema = 'public'",
  );
  tableCount = rows[0].n;
} catch (error) {
  const code = error.code;
  if (code === "3D000") {
    databaseExists = false;
    console.error(`FAIL  the database in DATABASE_URL does not exist.`);
    console.error(`      Create it first, e.g.  createdb <name>   or   CREATE DATABASE <name>;`);
  } else if (code === "28P01") {
    console.error("FAIL  database authentication failed — check the user/password in DATABASE_URL.");
  } else if (["ECONNREFUSED", "ETIMEDOUT", "ENOTFOUND"].includes(code)) {
    console.error(`FAIL  cannot reach the database: ${error.message}`);
    console.error("      Is PostgreSQL running? Are the host and port in DATABASE_URL correct?");
  } else {
    console.error(`FAIL  could not inspect the database: ${error.message}`);
  }
} finally {
  await client.end().catch(() => {});
}

if (tableCount === null) process.exit(databaseExists ? 1 : 1);

const fresh = tableCount === 0;
if (fresh) {
  console.log("This database has no tables yet — creating the full schema (nothing to lose).");
} else {
  console.log(`This database already has ${tableCount} table(s) — running push interactively so`);
  console.log("any destructive change needs your confirmation.");
}

// `--force` only on a fresh database; otherwise let drizzle-kit prompt.
const args = ["drizzle-kit", "push", ...(fresh ? ["--force"] : [])];
const result = spawnSync("npx", args, { stdio: "inherit", shell: process.platform === "win32" });
process.exit(result.status ?? 1);
