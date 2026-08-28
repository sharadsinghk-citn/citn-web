/* eslint-disable */
// Real-world dashboard flow benchmark.
// Replays the EXACT request sequences each page performs (same order,
// same concurrency) through the production Next.js server → Express
// backend → (simulated) DB, with real cookie auth.
//
// Usage: node test/flowBench.js

const zlib = require("zlib");
const NEXT = "http://127.0.0.1:3000";

let cookie = "";

async function login(username) {
  const t0 = performance.now();
  const res = await fetch(`${NEXT}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password: "test123" }),
  });
  const ms = performance.now() - t0;
  if (!res.ok) throw new Error(`login ${username} failed: ${res.status}`);
  const setCookie = res.headers.get("set-cookie") || "";
  cookie = setCookie.split(";")[0];
  return ms;
}

async function req(path, opts = {}) {
  const t0 = performance.now();
  const res = await fetch(`${NEXT}${path}`, {
    headers: { cookie, "accept-encoding": "gzip" },
    ...opts,
  });
  const body = Buffer.from(await res.arrayBuffer());
  const ms = performance.now() - t0;
  // wire size: gzip-compress body if the response was gzip-encoded
  const enc = res.headers.get("content-encoding");
  const wire = enc === "gzip" ? zlib.gzipSync(body, { level: 6 }).length : body.length;
  return { path, status: res.status, ms, wire, size: body.length };
}

async function stage(name, paths, { sequential = false } = {}) {
  const t0 = performance.now();
  let results;
  if (sequential) {
    results = [];
    for (const p of paths) results.push(await req(p));
  } else {
    results = await Promise.all(paths.map((p) => req(p)));
  }
  const ms = performance.now() - t0;
  return { name, ms, results };
}

function summarize(flowName, loginMs, stages) {
  const all = stages.flatMap((s) => s.results);
  const totalWire = all.reduce((a, r) => a + r.wire, 0);
  const wallMs = stages.reduce((a, s) => a + s.ms, 0) + (loginMs || 0);
  const slowest = [...all].sort((a, b) => b.ms - a.ms)[0];
  const errors = all.filter((r) => r.status >= 500);
  console.log(`\n### ${flowName}`);
  if (loginMs) console.log(`  login: ${loginMs.toFixed(0)} ms`);
  for (const s of stages) {
    console.log(`  ${s.name}: ${s.ms.toFixed(0)} ms  (${s.results.length} req)`);
    for (const r of s.results) {
      console.log(`      ${String(r.status).padEnd(4)} ${r.ms.toFixed(0).padStart(5)} ms  ${(r.wire / 1024).toFixed(1).padStart(7)} KB wire  ${r.path}`);
    }
  }
  console.log(`  TOTAL: ${all.length + (loginMs ? 1 : 0)} requests, ${(totalWire / 1024).toFixed(1)} KB wire, network-complete in ${wallMs.toFixed(0)} ms, slowest: ${slowest.path} (${slowest.ms.toFixed(0)} ms), 5xx errors: ${errors.length}`);
  return { flowName, requests: all.length, totalWireKB: totalWire / 1024, wallMs, all };
}

(async () => {
  const perEndpoint = new Map();
  const record = (r) => {
    const key = r.path.split("?")[0].replace(/\/\d+(\/|$)/g, "/:id$1");
    if (!perEndpoint.has(key)) perEndpoint.set(key, []);
    perEndpoint.get(key).push(r);
  };

  /* ================= ADMIN ================= */
  const aLogin = await login("admin");

  const adminDashboard = async () => [
    await stage("dashboard shell (HTML)", ["/admin/dashboard"]),
    await stage("dashboard APIs (parallel)", [
      "/api/admin/dashboard/stats",
      "/api/admin/students",
      "/api/admin/courses",
      "/api/enrollments?limit=50",
      "/api/fees/pending",
    ]),
  ];

  let stages = await adminDashboard();
  const admin1 = summarize("ADMIN: Login → Dashboard (first load)", aLogin, stages);
  stages.flatMap((s) => s.results).forEach(record);

  stages = await adminDashboard();
  summarize("ADMIN: Dashboard (subsequent load)", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  stages = [
    await stage("students shell", ["/admin/students"]),
    await stage("students API", ["/api/admin/students"]),
  ];
  summarize("ADMIN: Dashboard → Students", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  stages = [
    await stage("teachers shell", ["/admin/teachers"]),
    await stage("teachers API", ["/api/admin/employees"]),
  ];
  summarize("ADMIN: Dashboard → Teachers", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  stages = [
    await stage("certificates shell", ["/admin/certificates"]),
    await stage("certificates APIs (parallel)", [
      "/api/admin/certificate/list?page=1&pageSize=20",
      "/api/admin/certificate/stats",
      "/api/admin/students", // generate-tab dropdown loads on mount
    ]),
  ];
  summarize("ADMIN: Dashboard → Certificates", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  stages = [
    await stage("cert search (debounced, server-side)", [
      "/api/admin/certificate/list?search=CERT-2026-000100&page=1&pageSize=20",
    ]),
    await stage("cert filter", [
      "/api/admin/certificate/list?type=diploma&page=1&pageSize=20",
    ]),
    await stage("cert details (metadata)", ["/api/admin/certificate/100"]),
  ];
  summarize("ADMIN: Certificates search/filter/details", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  // Student details page — replicates the page's actual (sequential) waterfall
  stages = [
    await stage("student details shell", ["/admin/students/5"]),
    await stage("details waterfall (PRE-FIX sequential order, for comparison)", [
      "/api/student/5",
      "/api/admin/students/5",
      "/api/student/courses/5",
      "/api/fees/installments/5",
      "/api/fees/summary/5",
      "/api/student/5/attendance",
      "/api/student/5/marks",
      "/api/admin/students/5/photo",
    ], { sequential: true }),
  ];
  summarize("ADMIN: Student Details (PRE-FIX sequential, comparison)", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  // Same requests fully parallel — the achievable target
  stages = [
    await stage("details AS SHIPPED (all independent requests parallel)", [
      "/api/student/5",
      "/api/admin/students/5",
      "/api/student/courses/5",
      "/api/fees/installments/5",
      "/api/fees/summary/5",
      "/api/student/5/attendance",
      "/api/student/5/marks",
      "/api/admin/students/5/photo",
    ]),
  ];
  summarize("ADMIN: Dashboard → Student Details (as shipped: parallel)", 0, stages);

  /* ================= STUDENT ================= */
  const sLogin = await login("student5");

  const studentDashboardCurrent = async () => [
    await stage("dashboard shell (HTML)", ["/student/dashboard"]),
    await stage("profile (PRE-FIX: blocked next stage)", ["/api/student/my/profile"]),
    await stage("data batch (parallel, after profile)", [
      "/api/student/my/courses",
      "/api/students/fees/installments/me",
      "/api/student/my/marks",
      "/api/student/certificates/my",
      "/api/student/5/photo",
    ]),
  ];

  stages = await studentDashboardCurrent();
  summarize("STUDENT: Login → Dashboard (PRE-FIX: profile → batch, comparison)", sLogin, stages);
  stages.flatMap((s) => s.results).forEach(record);

  stages = await studentDashboardCurrent();
  summarize("STUDENT: Dashboard PRE-FIX (subsequent load)", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  // Flat-parallel variant (the achievable target)
  stages = [
    await stage("shell", ["/student/dashboard"]),
    await stage("ALL data parallel AS SHIPPED (profile no longer blocking)", [
      "/api/student/my/profile",
      "/api/student/my/courses",
      "/api/students/fees/installments/me",
      "/api/student/my/marks",
      "/api/student/certificates/my",
    ]),
  ];
  summarize("STUDENT: Login → Dashboard (as shipped: fully parallel)", 0, stages);

  stages = [
    await stage("marks page", ["/student/marks", "/api/student/my/marks"]),
    await stage("courses page", ["/student/courses", "/api/student/my/courses"]),
    await stage("fees page (as shipped: JWT 'me' endpoints)", [
      "/student/fees",
      "/api/students/fees/summary/me",
      "/api/students/fees/installments/me",
    ]),
  ];
  summarize("STUDENT: navigation to Marks/Courses/Fees", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  // Certificate re-open (dashboard tab uses already-fetched data → only the my-certs API on refetch)
  stages = [await stage("re-open certificates (data refetch)", ["/api/student/certificates/my"])];
  summarize("STUDENT: Certificate tab re-open", 0, stages);

  /* ================= TEACHER ================= */
  const tLogin = await login("teacher1");
  const teacherDash = async () => [
    await stage("dashboard shell", ["/teacher/dashboard"]),
    await stage("APIs (parallel)", [
      "/api/teacher/my/courses",
      "/api/teacher/my/resources",
      "/api/teacher/mycourse/students",
    ]),
  ];
  stages = await teacherDash();
  summarize("TEACHER: Login → Dashboard (first load)", tLogin, stages);
  stages.flatMap((s) => s.results).forEach(record);
  stages = await teacherDash();
  summarize("TEACHER: Dashboard (subsequent)", 0, stages);
  stages.flatMap((s) => s.results).forEach(record);

  /* ================= endpoint table ================= */
  console.log("\n\n=== PER-ENDPOINT SUMMARY (all samples above) ===");
  const rows = [];
  for (const [key, samples] of perEndpoint) {
    const times = samples.map((s) => s.ms).sort((a, b) => a - b);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const p95 = times[Math.min(times.length - 1, Math.floor(times.length * 0.95))];
    const wire = samples.reduce((a, s) => a + s.wire, 0) / samples.length;
    rows.push({ key, n: samples.length, avg, p95, wireKB: wire / 1024 });
  }
  rows.sort((a, b) => b.avg - a.avg);
  console.log("endpoint".padEnd(55), "n".padStart(3), "avg ms".padStart(8), "p95 ms".padStart(8), "avg wire KB".padStart(12));
  for (const r of rows) {
    console.log(r.key.padEnd(55), String(r.n).padStart(3), r.avg.toFixed(1).padStart(8), r.p95.toFixed(1).padStart(8), r.wireKB.toFixed(1).padStart(12));
  }
})().catch((e) => { console.error(e); process.exit(1); });
