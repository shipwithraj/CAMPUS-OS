#!/usr/bin/env node
// Verifies that DATABASE_URL is reachable AND that every table the application
// queries exists in *that* database. Catches the "push went to the wrong
// database" class of bug that a plain connectivity check cannot see.
//
// Usage: node scripts/db-verify.mjs      (exits non-zero when the schema is missing)
import fs from "node:fs";
import pg from "pg";

function loadEnvFile() {
  if (process.env.DATABASE_URL || !fs.existsSync(".env")) return;
  for (const line of fs.readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadEnvFile();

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

// A few columns that the core flows depend on; catches an out-of-date schema.
const REQUIRED_COLUMNS = [
  ["users", "email"],
  ["users", "password_hash"],
  ["users", "points"],
  ["events", "capacity"],
  ["events", "deadline"],
  ["events", "certificate_enabled"],
  ["registrations", "code"],
  ["registrations", "status"],
  ["certificates", "cert_id"],
  ["notifications", "dedupe_key"],
];

const redact = (url) => {
  try {
    const u = new URL(url);
    if (u.password) u.password = "***";
    return u.toString();
  } catch {
    return "(unparseable)";
  }
};

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("FAIL  DATABASE_URL is not set (checked the environment and .env).");
  console.error("      Copy .env.example to .env and set DATABASE_URL.");
  process.exit(1);
}

console.log(`Database: ${redact(url)}`);

const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 10_000 });
try {
  await client.connect();
} catch (error) {
  console.error(`FAIL  cannot connect: ${error.message}`);
  console.error("      Confirm PostgreSQL is running and the host/port/credentials are correct.");
  process.exit(1);
}

let failures = 0;

// 1. Connectivity
const { rows: versionRows } = await client.query("select version()");
console.log(`PASS  connected — ${versionRows[0].version.split(",")[0]}`);

// 2. Tables
const { rows: tableRows } = await client.query(
  "select table_name from information_schema.tables where table_schema = 'public'",
);
const present = new Set(tableRows.map((r) => r.table_name));
const missingTables = REQUIRED_TABLES.filter((t) => !present.has(t));

if (missingTables.length) {
  failures++;
  console.error(`FAIL  missing tables: ${missingTables.join(", ")}`);
  console.error("      Run `npm run db:push` to create them in THIS database.");
} else {
  console.log(`PASS  all ${REQUIRED_TABLES.length} required tables exist`);
}

// 3. Columns
if (!missingTables.length) {
  const { rows: columnRows } = await client.query(
    "select table_name, column_name from information_schema.columns where table_schema = 'public'",
  );
  const columns = new Set(columnRows.map((r) => `${r.table_name}.${r.column_name}`));
  const missingColumns = REQUIRED_COLUMNS.filter(([t, c]) => !columns.has(`${t}.${c}`)).map(([t, c]) => `${t}.${c}`);

  if (missingColumns.length) {
    failures++;
    console.error(`FAIL  missing columns: ${missingColumns.join(", ")}`);
    console.error("      Run `npm run db:push` to bring the schema up to date.");
  } else {
    console.log(`PASS  all ${REQUIRED_COLUMNS.length} required columns exist`);
  }
}

// 4. Read + write round-trip (rolled back, so no data is left behind)
if (!failures) {
  try {
    await client.query("begin");
    const stamp = `db-verify-${Date.now()}`;
    await client.query("insert into settings (key, value) values ($1, $2::jsonb)", [stamp, JSON.stringify({ ok: true })]);
    const { rows } = await client.query("select value from settings where key = $1", [stamp]);
    if (rows[0]?.value?.ok !== true) throw new Error("read-back returned unexpected data");
    await client.query("rollback");
    console.log("PASS  write + read round-trip works (transaction rolled back)");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    failures++;
    console.error(`FAIL  write/read round-trip failed: ${error.message}`);
  }
}

await client.end();

if (failures) {
  console.error(`\nDatabase verification FAILED (${failures} problem(s)).`);
  process.exit(1);
}
console.log("\nDatabase verification PASSED — the app and drizzle-kit target the same, complete schema.");
