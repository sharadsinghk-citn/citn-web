/* eslint-disable */
// Browser-level Time-To-Interactive measurement for the CITN dashboards.
//
// NOTE: this could NOT be executed in the validation sandbox (browser
// binary downloads are blocked there). Run it on the production PC:
//
//   1. cd backend
//   2. npm i -D playwright && npx playwright install chromium
//   3. Start the backend and `next start` as usual.
//   4. node test/ttiBench.browser.js http://localhost:3000 admin <password>
//
// It reports, per dashboard: navigation start → first contentful paint,
// DOMContentLoaded, network-idle ("data visible") and the number/bytes
// of requests — i.e. what a real user experiences, including JS
// execution and rendering, which HTTP-level benchmarks cannot capture.

const BASE = process.argv[2] || "http://localhost:3000";
const USER = process.argv[3] || "admin";
const PASS = process.argv[4] || "";

const FLOWS = {
  admin: ["/admin/dashboard", "/admin/students", "/admin/teachers", "/admin/certificates"],
  student: ["/student/dashboard", "/student/marks", "/student/courses", "/student/fees"],
  teacher: ["/teacher/dashboard", "/teacher/students"],
};

(async () => {
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();

  // login via the real login API to obtain the auth cookie
  const res = await page.request.post(`${BASE}/api/auth/login`, {
    data: { username: USER, password: PASS },
  });
  if (!res.ok()) throw new Error(`login failed: ${res.status()}`);
  const { role } = await res.json();
  const pages = FLOWS[role] || FLOWS.admin;

  for (const path of pages) {
    let reqCount = 0, bytes = 0;
    page.removeAllListeners("response");
    page.on("response", async (r) => {
      reqCount++;
      const len = Number(r.headers()["content-length"] || 0);
      bytes += len;
    });

    const t0 = Date.now();
    await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
    const domMs = Date.now() - t0;
    await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
    const idleMs = Date.now() - t0;

    const paint = await page.evaluate(() => {
      const fcp = performance.getEntriesByName("first-contentful-paint")[0];
      const nav = performance.getEntriesByType("navigation")[0];
      return {
        fcp: fcp ? Math.round(fcp.startTime) : null,
        ttfb: nav ? Math.round(nav.responseStart) : null,
        longTasks: performance.getEntriesByType("longtask")?.length ?? "n/a",
      };
    });

    console.log(
      `${path.padEnd(28)} TTFB ${String(paint.ttfb).padStart(5)} ms | ` +
      `FCP ${String(paint.fcp).padStart(5)} ms | DOM ${String(domMs).padStart(5)} ms | ` +
      `interactive(net-idle) ${String(idleMs).padStart(5)} ms | ${reqCount} req, ${(bytes / 1024).toFixed(0)} KB`
    );
  }

  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
