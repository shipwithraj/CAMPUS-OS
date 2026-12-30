#!/usr/bin/env node
// Wipe & reseed demo data through the running app (idempotent). The server also auto-seeds an empty database on boot.
// Usage: BASE_URL=http://localhost:3000 node scripts/seed.mjs
const BASE = process.env.BASE_URL || "http://localhost:3000";
const login = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "admin@campusos.in", password: "Admin@123" }) });
if (!login.ok) {
  console.error("Admin login failed — start the server first (it auto-seeds an empty database).");
  process.exit(1);
}
const { data } = await login.json();
const res = await fetch(`${BASE}/api/admin/reseed`, { method: "POST", headers: { Authorization: `Bearer ${data.token}` } });
const json = await res.json();
console.log(res.ok ? "Seeded:" : "Seed failed:", json.data ?? json.message);
process.exit(res.ok ? 0 : 1);
