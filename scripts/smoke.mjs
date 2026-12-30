#!/usr/bin/env node
// CampusOS end-to-end smoke test. Plain Node (>=18) + fetch; uses `pg` (already a dependency) for independent DB counts.
// Usage: BASE_URL=http://localhost:3000 node scripts/smoke.mjs
import fs from "node:fs";
import pg from "pg";

const BASE = process.env.BASE_URL || "http://localhost:3000";
if (!process.env.DATABASE_URL && fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"]*)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const q = async (sql, params = []) => (await db.query(sql, params)).rows;

let failures = 0;
const results = [];
function check(name, cond, detail = "") {
  results.push({ name, ok: !!cond });
  if (!cond) failures++;
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
}
async function call(path, { token, method, body } = {}) {
  const res = await fetch(BASE + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, data: json?.data };
}
const login = async (email, password) => (await call("/api/auth/login", { body: { email, password } }));

try {
  // 1. Student login
  const s = await login("student@campusos.in", "Student@123");
  check("1. Demo student login → 200 + JWT", s.status === 200 && s.data?.token?.split(".").length === 3);
  const student = s.data.token;
  const studentId = s.data.user.id;

  // 2. Dashboard vs DB
  const dash = await call("/api/student/dashboard", { token: student });
  const [dbStu] = await q(`select count(*)::int registered, count(*) filter (where status='attended')::int attended,
    (select count(*)::int from certificates where user_id=$1) certs, (select points from users where id=$1) points from registrations where user_id=$1`, [studentId]);
  const st = dash.data?.stats ?? {};
  check("2. Student dashboard stats equal DB counts", dash.status === 200 && st.registered === dbStu.registered && st.attended === dbStu.attended && st.certificates === dbStu.certs && st.points === dbStu.points && st.registered > 0,
    `api=${JSON.stringify({ r: st.registered, a: st.attended, c: st.certificates, p: st.points })} db=${JSON.stringify(dbStu)}`);

  // 3. Recommendations
  const recs = await call("/api/student/recommendations?limit=6", { token: student });
  const items = recs.data?.items ?? [];
  check("3. Recommendations ≥3 with matchScore 50–99 and reasons", items.length >= 3 && items.every((i) => i.matchScore >= 50 && i.matchScore <= 99 && i.reasons.length >= 2), `top=${items.slice(0, 3).map((i) => `${i.title}:${i.matchScore}%`).join(", ")}`);
  check("3b. ≥3 recommendations at ≥80% match", items.filter((i) => i.matchScore >= 80).length >= 3);

  // 4. Registration flow with a fresh student
  const stamp = Date.now();
  const reg = await call("/api/auth/register", { body: { name: "Kavya Raval", email: `kavya.raval.${stamp}@campusos.in`, password: "Campus@123", department: "IT", interests: ["Cloud & DevOps", "Coding"] } });
  check("4a. New student signup → 201", reg.status === 201);
  const fresh = reg.data.token;
  const [club] = await q(`select id from users where email='club@campusos.in'`);
  const [target] = await q(`select e.id, e.title from events e join users u on u.club_id=e.club_id
    where u.email='club@campusos.in' and e.status='published' and e.deadline > now() and e.certificate_enabled
    order by (e.capacity - (select count(*) from registrations r where r.event_id=e.id)) desc limit 1`);
  const r1 = await call(`/api/events/${target.id}/register`, { token: fresh, body: {} });
  check(`4b. Register for open event (${target.title}) → 201`, r1.status === 201, `status=${r1.status} ${r1.json?.message}`);
  const r2 = await call(`/api/events/${target.id}/register`, { token: fresh, body: {} });
  check("4c. Duplicate registration → 409", r2.status === 409);
  const [full] = await q(`select e.id from events e where e.status='published' and e.deadline > now() and (select count(*) from registrations r where r.event_id=e.id) >= e.capacity limit 1`);
  const r3 = full ? await call(`/api/events/${full.id}/register`, { token: fresh, body: {} }) : { status: 0 };
  check("4d. Full event → 409 with overflow message", r3.status === 409 && /full/i.test(r3.json?.message ?? ""), r3.json?.message);

  // 5. QR pass
  const detail = await call(`/api/events/${target.id}`, { token: fresh });
  const pass = detail.data?.myRegistration;
  check("5. QR pass has signed token + human code", pass?.passToken?.split(".").length === 3 && /^CE-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(pass?.code ?? ""), pass?.code);

  // 6. Scan
  const c = await login("club@campusos.in", "Club@123");
  const clubToken = c.data.token;
  const scan1 = await call("/api/attendance/scan", { token: clubToken, body: { code: pass.passToken, eventId: target.id } });
  check("6a. Organizer scans QR → 200", scan1.status === 200, scan1.json?.message);
  const scan2 = await call("/api/attendance/scan", { token: clubToken, body: { code: pass.passToken, eventId: target.id } });
  check("6b. Re-scan same QR → 409", scan2.status === 409);
  const scan3 = await call("/api/attendance/scan", { token: clubToken, body: { code: "CE-ZZZZ-ZZZZ", eventId: target.id } });
  const scan3b = await call("/api/attendance/scan", { token: clubToken, body: { code: "forged.token.value", eventId: target.id } });
  check("6c. Invalid QR → 400/404", [400, 404].includes(scan3.status) && scan3b.status === 400, `${scan3.status}/${scan3b.status}`);
  const scan4 = await call("/api/attendance/scan", { token: student, body: { code: pass.code, eventId: target.id } });
  check("6d. Scan by student role → 403", scan4.status === 403);

  // 7. Certificate
  const certId = scan1.data?.certificateId;
  check("7a. Certificate issued with CERT-2026-XXXXX id", /^CERT-2026-[A-Z0-9]{5}$/.test(certId ?? ""), certId);
  const verify = await call(`/api/certificates/${certId}`);
  check("7b. Public verify endpoint returns VERIFIED", verify.status === 200 && verify.data?.status === "VERIFIED");

  // 8. Admin analytics
  const a = await login("admin@campusos.in", "Admin@123");
  const admin = a.data.token;
  const an = await call("/api/admin/analytics", { token: admin });
  const [t] = await q(`select (select count(*)::int from events) events, (select count(*)::int from users where role='student') students,
    (select count(*)::int from registrations) regs, (select count(*)::int from registrations where status='attended') att, (select count(*)::int from certificates) certs, (select count(*)::int from clubs where approved) clubs`);
  const tt = an.data?.totals ?? {};
  check("8. Admin analytics totals equal DB aggregation", an.status === 200 && tt.totalEvents === t.events && tt.totalStudents === t.students && tt.totalRegistrations === t.regs && tt.totalAttendance === t.att && tt.certificatesIssued === t.certs && tt.totalClubs === t.clubs,
    `api=${JSON.stringify(tt)} db=${JSON.stringify(t)}`);

  // 9. Realtime
  const [second] = await q(`select e.id from events e where e.status='published' and e.deadline > now() and (select count(*) from registrations r where r.event_id=e.id) < e.capacity
    and not exists (select 1 from registrations r join users u on u.id=r.user_id where r.event_id=e.id and u.email like 'kavya.raval.${stamp}%') order by e.id limit 1`);
  const ctrl = new AbortController();
  const stream = await fetch(`${BASE}/api/stream`, { headers: { Authorization: `Bearer ${admin}` }, signal: ctrl.signal });
  const reader = stream.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  const waitFor = async (pred, ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const chunk = await Promise.race([reader.read(), new Promise((r) => setTimeout(() => r({ timeout: true }), end - Date.now()))]);
      if (chunk.timeout || chunk.done) return false;
      buf += dec.decode(chunk.value);
      if (pred(buf)) return true;
    }
    return false;
  };
  const ready = await waitFor((b) => b.includes("event: ready"), 5000);
  const live = call(`/api/events/${second.id}/register`, { token: fresh, body: {} });
  const got = await waitFor((b) => b.includes('"registration:new"') && b.includes(`"eventId":${second.id}`), 6000);
  await live;
  ctrl.abort();
  check("9. Realtime stream connects and emits registration:new", ready && got);

  // 10. Leaderboard
  const lb = await call("/api/leaderboard");
  const rows = lb.data?.items ?? [];
  const sorted = rows.every((r, i) => i === 0 || rows[i - 1].points >= r.points);
  check("10. Leaderboard sorted desc, points > 0, realistic names", rows.length >= 10 && sorted && rows[0].points > 0 && rows.every((r) => /^[A-Z][a-z]+ [A-Z][a-z]+$/.test(r.name)));

  // B5 data gate
  const [d] = await q(`select (select count(*)::int from events) events, (select count(*)::int from users where role='student') students, (select count(*)::int from clubs) clubs,
    (select count(distinct event_id)::int from registrations) events_with_regs, (select count(*)::int from notifications) notes, (select count(*)::int from certificates) certs`);
  check("B5a. Data volume (events≥30, students≥50, clubs≥6, notifications, certificates)", d.events >= 30 && d.students >= 50 && d.clubs >= 6 && d.events_with_regs >= 30 && d.notes > 0 && d.certs > 0, JSON.stringify(d));
  const rates = await q(`select e.title, count(*) filter (where r.status='attended')::float / nullif(count(*),0) rate from events e join registrations r on r.event_id=e.id where e.end_at < now() group by e.id`);
  check("B5b. Past events attendance 55–95%", rates.length > 5 && rates.every((r) => r.rate >= 0.55 && r.rate <= 0.96), rates.map((r) => Math.round(r.rate * 100)).join(","));
  const ins = await call("/api/admin/insights", { token: admin });
  const dist = ins.data?.distribution ?? {};
  check("B5c. All four live health classes present", ["high_demand", "healthy", "low", "at_risk"].every((h) => dist[h] > 0), JSON.stringify(dist));
  const all = JSON.stringify([(await call("/api/events?status=all", { token: student })).json, lb.json, dash.json, recs.json]);
  check("B5d. No placeholder strings in responses", !/\btest\b|Test Event|\bfoo\b|User123|\bABC\b|Lorem/i.test(all));
  const ask = await call("/api/ai/ask", { token: admin, body: { question: "Which events are at risk?" } });
  check("B5e. Ask-the-AI answers with numbers", ask.status === 200 && /\d+\/\d+/.test(ask.data?.answer ?? ""));
} catch (error) {
  failures++;
  console.log("FAIL  smoke crashed —", error?.message ?? error);
} finally {
  await db.end();
}
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
process.exit(failures ? 1 : 0);
