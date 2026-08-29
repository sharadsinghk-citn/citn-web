# Performance Optimization Report

Full-stack performance pass — audit-driven, targeted changes only.
No functionality, layouts, branding, permissions or workflows were changed.

> **Measurement environment:** this repo's backend targets SQL Server on a
> self-hosted Windows PC, which is not available in the CI sandbox. Payload
> sizes, wire sizes, compression ratios and request counts below are **real
> measured values** (actual controller output shapes at simulated realistic
> volumes: 3,000 students / 800 enrollments / 800 certificates, over real
> HTTP). Database *query-time* improvements from the new indexes could not
> be measured in-sandbox and should be observed on the production machine.

---

## 1. Problems discovered (audit findings)

### Backend
| # | Problem | Impact |
|---|---------|--------|
| 1 | `middleware/auth.js` wrote 4–6 `console.log` lines **per request** — including the JWT secret, full auth header and cookies | Console I/O on every API call + serious security leak |
| 2 | `routes/auth.js` logged the JWT signing secret twice per login | Security leak |
| 3 | `config/db.js` called `mssql.connect()` + logged "Database connected" on **every** `connectDB()` call; no pool limits configured | Log I/O per query; unbounded connection growth risk on a single PC |
| 4 | No HTTP compression | 619 KB students list crossed the wire uncompressed |
| 5 | No cache headers on `/images`, `/uploads`, `/certificates` | Static assets re-downloaded on every navigation |
| 6 | `/students/no-course` and `/faculty/no-course` returned **full row lists** when the dashboard only needed the counts | 25+ KB and 2 extra requests for two numbers |
| 7 | `/api/enrollments` returned the entire table (incl. long `Message` text) when the dashboard shows 5 rows/page | 212 KB payload |
| 8 | Certificate list endpoint returned all rows and ran 2 × `fs.existsSync` per row | Unbounded payload + ~1.5 ms of sync file-system stats per 800-row request |
| 9 | No indexes for hot lookups (login by username, per-student courses/fees/marks/attendance, enrollment ordering, certificate list ordering) | Full scans as data grows |

### Frontend
| # | Problem | Impact |
|---|---------|--------|
| 10 | Admin dashboard fired **8 API requests**; 3 were unnecessary (`/employees`, `/students/no-course`, `/faculty/no-course` — used only for stats the stats endpoint already/now covers) | Extra requests + ~250 KB wasted payload |
| 11 | Student dashboard fetched **courses twice, marks twice**, plus a **dead request** to `/api/fees/installments/1` (hardcoded student ID `1`; response never used) | 3 wasted API calls per dashboard load |
| 12 | Admin certificates page refetched the **stats aggregates on every (debounced) search change** | Unnecessary aggregate queries |
| 13 | Certificate list rendered every record with no pagination | Unbounded DOM/payload growth |

### Already healthy (no change needed)
- Auth state: JWT decoded client-side in `AuthContext` — **no repeated `/me` calls** anywhere.
- No polling loops anywhere in the app.
- Teacher dashboard: 3 small parallel requests — fine as-is.
- Tables render 10–20 rows/page client-side (DOM is fine); search inputs that filter **locally** don't need debouncing (no network requests). The one search box that hits the API (certificates) was already debounced at 350 ms.
- Certificate previews were already lazy — the PDF `iframe` only loads when the details modal is opened; the list transfers metadata only.

---

## 2. Changes made

### Backend
- **`config/db.js`** — single shared `ConnectionPool` (created once, reused by every request), pool capped at `max: 10` with idle timeout, error listener, retry-safe on failed connect. No more per-call logging.
- **`middleware/auth.js`** — all per-request logging removed (incl. secret leak).
- **`routes/auth.js`** — secret logging removed from login.
- **`app.js`** — gzip via `compression` (threshold 1 KB — tiny responses skip it); cache headers for static files (`/images`, `/uploads`: 1 day; `/certificates`: 7 days + immutable since generated filenames are timestamp-unique).
- **`adminController.getEnhancedDashboardStats`** — now also returns `studentsWithoutCourse`, `teachersWithoutCourse` and `enrollments.rejected` as COUNT-only queries (in the same parallel batch), so the dashboard no longer downloads row lists for those numbers.
- **`enrollmentController.getAllEnrollments`** — optional `?limit=N` (TOP N, capped at 500); dashboard uses `limit=50`. Full list still returned without the param (enrollments management page unchanged).
- **`certificateController.listCertificates`** — server-side pagination (`?page=&pageSize=`, OFFSET/FETCH + `COUNT(*) OVER()`), capped at 100/page; legacy array shape preserved when `page` is absent. List mapping no longer stats the disk per row (real disk checks only for details/download/generate).
- **`scripts/ensurePerformanceIndexes.js`** *(new)* — guarded, per-index try/catch creation of 7 targeted indexes matching real query patterns:
  - `UserDetail (UserName, Active)` — login
  - `StudentCourseMap (StudentId, Active) INCLUDE (CourseId)` — per-student courses
  - `StudentCourseFees (StudentId, Active)` — fees summary/history
  - `StudentMarksDetail (StudentId)` — marks
  - `StudentAttendance (StudentId, AttendanceDate)` — attendance history
  - `CourseEnrollments (CreatedAt DESC)` — recent enrollments ordering
  - `StudentCertificate (Active, CreatedOn DESC)` — certificate list ordering
  (No blind indexing — each maps to a real `WHERE`/`ORDER BY` in the code. `StudentCertificate` already had unique indexes on CertificateNumber, Student+Course+Type, and StudentId from the previous task.)

### Frontend
- **Admin dashboard** — 8 requests → **5** (`stats`, `students`, `courses`, `enrollments?limit=50`, `fees/pending`); stat cards read from the single stats endpoint; dead `teachers` state removed.
- **Student dashboard** — 8 data requests → **5** (profile, courses ×1, fees ×1, marks ×1, certificates ×1); `totalCourses`/`averageMarks` now derived from the already-fetched data; dead `/api/fees/installments/1` call removed.
- **Admin certificates page** — server-side pagination (20/page) with Previous/Next; stats fetched once on mount and refreshed only after generate/revoke/restore (not on every search); search remains debounced (350 ms).

---

## 3. Before / after measurements (actual)

### Admin Dashboard (simulated 3,000 students, 800 enrollments, 400 pending fees)

```text
BEFORE:
  API requests: 8
  Wire payload: 967.8 KB   (no compression existed)

AFTER:
  API requests: 5
  Wire payload: 48.0 KB    (gzip, trimmed request set)

  → 95% less data transferred, 3 fewer requests
```

### Certificate Management page (800 certificates)

```text
BEFORE:  GET /certificate/list (all rows)      498.7 KB wire, all rows rendered
AFTER:   GET /certificate/list?page=1&size=20    1.1 KB wire, 20 rows rendered

  → 99.8% less data per page view
Server-side per-request cost: 2×fs.existsSync per row removed
  (~1.5 ms sync I/O per 800-row request → 0 ms)
```

### Students list endpoint (3,000 rows, real HTTP, localhost)

```text
BEFORE (no gzip):  618.9 KB on the wire, avg 7.6 ms
AFTER  (gzip):      42.4 KB on the wire, avg 13.5 ms local CPU
  → 93% smaller. (~6 ms extra CPU locally; over LAN/Wi-Fi/WAN the
    transfer-time saving vastly outweighs it.)
```

### Student Dashboard

```text
BEFORE: 8 data requests (courses ×2, marks ×2, fees ×2 — one to a wrong
        hardcoded endpoint, profile, certificates)
AFTER:  5 data requests (each dataset fetched exactly once)
```

### Per-request server overhead

```text
BEFORE: 4–6 console.log writes per API call (auth middleware)
        + 1 "Database connected" log per connectDB() call
AFTER:  0 log writes on the request hot path
```

### Frontend bundle

```text
BEFORE: 2,276 KB client chunks (production build)
AFTER:  2,280 KB client chunks (±0%)
```
The audit showed the bundle was *not* the bottleneck (largest page-specific
chunks are the dashboards at normal sizes; lucide icons are tree-shaken;
no duplicate/heavy chart libraries found), so per the "don't blindly
optimize" rule, no bundle surgery was done.

---

## 4. Verification

- `backend/test/certificateFlow.smoke.js` — **37/37 checks pass** (full
  certificate flow incl. new pagination, duplicate protection, permissions,
  verification, revoke/restore).
- `tsc --noEmit` — clean; `next build` — clean (90/90 pages).
- All modified backend files pass `node --check`.
- `backend/test/perfBench.js before|after` reproduces the payload numbers.

---

## 5. Remaining bottlenecks / future considerations

1. **Students list is still a full list** (42 KB gzipped @ 3,000 rows). The
   admin dashboard/students pages filter it client-side (existing UX
   "smartMatch" search). Fine well past 10k students now that it's
   compressed; if the school grows far beyond that, move those two tables
   to the same server-side pagination pattern used by certificates.
2. **PDF conversion** (`convert.py`, MS Word via docx2pdf) is synchronous
   per certificate generation (~seconds). It's admin-initiated and rare, so
   acceptable — but a background queue would remove the wait if generation
   volume grows.
3. **Framer-motion animations** on the student dashboard are moderate; they
   passed the audit (entrance transitions only, no continuous animation
   loops) and were kept per the "don't change the UI" rule.
4. Index effectiveness should be confirmed on the production SQL Server
   with `SET STATISTICS IO ON` once real data volumes are present.

---

# Phase 4 — Real-World Performance Validation (2026-08-28)

**Question answered:** is the application actually fast when a real user
operates it — not just in isolated unit benchmarks?

## Methodology (and what is real vs simulated)

The full production stack was run end-to-end in the validation sandbox:

* **Real** Express backend (`src/app.js` unmodified — all routes, JWT auth,
  bcrypt, compression, serialization).
* **Real** Next.js production server (`next build` + `next start`) — every
  request goes through the real proxy route handlers with real cookie auth.
* **Real HTTP** for every number below (no mocked fetches).
* **Simulated:** only the SQL Server driver (`config/db.js`) was replaced
  in-process with a fake serving realistic volumes (3,000 students,
  40 courses, 800 enrollments, 800 certificates, 60 employees) using this
  **stated latency model** (approximates a warm local SQL Server):
  indexed lookup 2 ms · per-student set 3 ms · aggregate over 3k rows
  10–12 ms · full student list 35 ms · pending-fees aggregation 25 ms ·
  enrollments TOP 50 5 ms / full 15 ms · certificate page 4 ms.
* **Could not be measured here** (and is honestly not claimed):
  real SQL Server query timings/plans → run `docs/sql/perf-validation.sql`
  on the production PC; browser Time-To-Interactive → browser downloads are
  blocked in the sandbox; run `backend/test/ttiBench.browser.js` on the
  production PC (instructions inside the file).
* All times below are **localhost** times: they exclude real network RTT and
  bandwidth, which makes the payload-size fixes *more* important in
  production, not less (528 KB at 50 Mbps ≈ 85 ms transfer alone; far worse
  on Wi-Fi/mobile).
* "Teams" pages were requested in the test plan but **do not exist in this
  codebase** — nothing to measure.

Harness: `backend/test/fakeDb.js`, `e2eHarness.js`, `flowBench.js`,
`loadTest.js` (all committed, re-runnable).

## Critical findings — real bugs found by measuring

| # | Finding (measured) | Root cause | Fix shipped |
|---|--------------------|-----------|-------------|
| 1 | **The proxy layer silently destroyed all compression.** Browser received 528,112 B for the students list vs 22,357 B served by Express. Admin dashboard = **800.6 KB** per load instead of ~50 KB. | Next route handlers `fetch()` the backend (undici auto-decompresses), then re-serialize with `NextResponse.json()`; Next.js does **not** compress route-handler responses (verified empirically — HTML pages were gzipped, API routes were not). | `frontend/src/lib/gzipJson.ts` — gzips JSON >1 KB in the proxy when the client accepts gzip; applied to the 5 catch-all proxies and the hot specific routes (students, students/[id], courses, employees, enrollments, fees/pending, attendance, marks). |
| 2 | **`/api/enrollments` proxy dropped the query string.** `?limit=50` was ignored → 800 rows / **218.8 KB** on every admin dashboard load instead of 50 rows / 1.1 KB, and the backend ran the full-table query. | Proxy route called the backend without forwarding `request.nextUrl.search`. | Query string now forwarded. |
| 3 | **Admin student-details page loaded the full 3,000-student list (515.7 KB) to show one student.** | `api/admin/students/[id]/route.ts` ignored the `id` and fetched `/api/admin/students/` (the whole list). | Route now proxies the real single-student endpoint `/api/students/:id` (0.5 KB). |
| 4 | **Student-details page ran 8 requests strictly sequentially:** 138–196 ms network-complete vs 27–53 ms parallel. | Seven independent try/catch blocks awaited one after another. | Same requests/error handling, now `Promise.allSettled` — measured **98 ms → 27 ms** after both fixes. |
| 5 | **Student dashboard waterfall:** profile blocked the 4-fetch batch although those endpoints identify the student from the JWT. | Sequential `await` before the batch. | Profile now loads in parallel with the batch (photo still after profile — it genuinely needs it). Dashboard data network-complete **31 ms → 19 ms**; larger absolute win on real network RTTs. |
| 6 | **Student fees page showed student #1's fees to every student** (`/api/fees/summary/1` hardcoded). Correctness bug found during flow replay. | Hardcoded id. | Switched to existing JWT-based `/api/students/fees/{summary,installments}/me` (same controllers, same response shape). |

## Dashboard load flows — before → after (measured, localhost)

| Flow | Requests | Wire transfer | Network-complete |
|------|----------|---------------|------------------|
| Admin: login → dashboard (first) | 7 → 7 | **800.6 → 57.1 KB (−93%)** | 236 → 180 ms |
| Admin: dashboard (repeat visit) | 6 | 800.6 → 57.1 KB | 71 → 80 ms |
| Admin: → Students | 2 | 519.3 → 52.1 KB | 59 → 70 ms |
| Admin: → Teachers | 2 | 13.7 → 4.5 KB | 17 → 15 ms |
| Admin: → Certificates | 4 | 531.4 → 53.4 KB | 63 → 62 ms |
| Admin: cert search+filter+details | 3 | 13.2 → 2.4 KB | 29 → 28 ms |
| Admin: → Student details | 9 → 8 | **527.0 → 3.2 KB** | **196 → 27 ms** |
| Student: login → dashboard (first) | 8 → 7 | 7.7 → 5.6 KB | 113 → ~90 ms (data phase 31→19 ms) |
| Student: → Marks / Courses / Fees | 7 | 13.8 → 11.7 KB | 39 → 36 ms |
| Student: certificate tab re-open | 1 | 0.6 KB | 8 ms |
| Teacher: login → dashboard (first) | 5 | 10.6 → 4.8 KB | 90 → 83 ms |
| Teacher: dashboard (repeat) | 4 | 10.6 → 4.8 KB | 23 → 18 ms |

Compression costs ~5–15 ms of CPU per large response on localhost (visible
in the near-equal times) and removes 90–95% of bytes — on any real network
link that trade is strongly positive.

## Slowest APIs (after fixes; localhost, includes simulated DB latency)

| Endpoint | Avg | p95 | Wire | Why it is the slowest | Priority |
|----------|-----|-----|------|----------------------|----------|
| `/api/admin/students` | 65–75 ms | ~116 ms | 48.6 KB | 3,000-row payload: 35 ms (simulated) query + JSON serialize + gzip + double hop. **Payload size, not the DB.** | HIGH (next optimization) |
| `POST /api/auth/login` | 59–104 ms | — | 0.3 KB | bcrypt cost 10 ≈ 60–90 ms CPU — intentional security cost, do **not** lower. | none |
| `/api/fees/pending` | ~73 ms | ~103 ms | 2.7 KB | 25 ms (simulated) aggregation + 400-row payload. Verify real plan on prod. | MED |
| `/api/enrollments?limit=50` | ~28–62 ms | ~100 ms | 1.1 KB | was full-table (218.8 KB) before the limit-forwarding fix. | fixed |
| `/api/admin/dashboard/stats` | ~30 ms | ~40 ms | 0.4 KB | 7 aggregate queries batched. | low |
| `/api/admin/courses` | ~35 ms | ~84 ms | 0.7 KB | `SELECT *` incl. long descriptions; small after gzip. | low |
| `/api/student/my/marks` | ~22 ms | ~35 ms | 0.3 KB | per-student indexed set. | none |
| `/api/teacher/mycourse/students` | ~17 ms | ~19 ms | 0.6 KB | 40-row join. | none |
| `/api/admin/certificate/list` (paged) | ~12 ms | ~14 ms | 1.0 KB | 20-row page, indexed. | none |
| `/api/student/my/profile` | ~8 ms | ~12 ms | 0.5 KB | single-row lookup. | none |

## Concurrency test (5/10/25/50 users, realistic mixed scenario, 20 s each)

Mix: student dashboards (4×), admin dashboard (2×), teacher dashboard (2×),
students list (2×), certificate list (2×), fresh logins (1×), with
200–600 ms think time. Non-destructive (reads + logins only).

| Users | Throughput | Errors | Admin dash avg/p95 | Student dash avg/p95 | Students list p95 | Backend CPU / RSS | Next CPU / RSS |
|-------|-----------|--------|--------------------|---------------------|-------------------|-------------------|----------------|
| 5 | 36.6 req/s | **0** | 71 / 126 ms | 23 / 42 ms | 85 ms | 12% / 142 MB | 21% / 225 MB |
| 10 | 73.1 req/s | **0** | 64 / 90 ms | 25 / 54 ms | 83 ms | 24% / 141 MB | 31% / 236 MB |
| 25 | 180.9 req/s | **0** | 109 / 286 ms | 40 / 115 ms | 346 ms | 52% / 151 MB | 56% / 301 MB |
| 50 | 252.3 req/s | **0** | 447 / 719 ms | 134 / 370 ms | 696 ms | 66% / 159 MB | 76% / 332 MB |

* **Zero errors at every level; no crash, no collapse.**
* **Degradation point: ~25 concurrent active users** for admin-heavy flows —
  p95 of the 3,000-row students list crosses 300 ms; at 50 users it reaches
  ~700 ms. Student/teacher flows stay under 400 ms p95 even at 50 users.
* Cause is **CPU (serializing/compressing the 3,000-row list), not the DB**
  — simulated DB latency was constant while response times tripled, and
  backend event-loop lag rose from ≤0.7 ms avg to 3.1 ms avg / 62 ms max.
* Resource class: CPU-bound (one core per Node process). Memory is not a
  concern (backend ≤190 MB, Next ≤350 MB RSS). Real school usage (a few
  staff + a class of students) sits far below the degradation point.

## Frontend rendering (code-level audit; browser TTI not runnable here)

* Students table renders **paginated (pageSize 10)** — no 3,000-row DOM.
* Admin dashboard slices all lists before rendering (`slice(...)` on
  enrollments/fees/students); student dashboard renders top 3/2 items.
* Client-side search filter over 3,000 records: **0.42 ms per keystroke**
  (measured) — no memoization needed; none added (per the "no blind
  useMemo" rule).
* No polling or auto-retry loops anywhere (grep-verified across dashboards).
* Minor gap: the teacher dashboard has no loading indicator (data pops in).

## Slow-backend resilience (every DB query forced to 2,500 ms)

* Login, all admin/student dashboard APIs: **all returned 200** in 2.5–5.0 s
  (stats = 5.0 s: two sequential query groups). No 5xx, no proxy timeout, no
  hang, no duplicate requests (no client retry loops exist).
* Student dashboard shows an explicit error + "Try Again" button if the
  profile fails; loading states exist on admin/student/certificate pages.

## Cache behaviour (verified with real HTTP)

* `/_next/static/*`: `Cache-Control: public, max-age=31536000, immutable`
  + ETag — assets are fully cached on second visit. ✅
* Backend static: uploads/images 1 d, certificates 7 d immutable (Phase 2). ✅
* Dynamic data is never stale: generated certificate **CERT-2026-000801
  appeared as the first row of list page 1 immediately** after `create`
  (total 800 → 801) — 92 ms end-to-end through the real proxy. ✅
* Certificate list transfers **metadata only** (1,184 B per 20-row page;
  fields are names/urls/flags — never file bytes). ✅
* API responses carry no explicit `Cache-Control`. Browsers do not reuse
  them in practice (no validators, credentialed fetches), but adding
  `no-store` in the proxies is a recommended hardening (not shipped —
  outside "smallest fix" scope).

## What still needs the production PC (cannot be validated in a sandbox)

1. **Real DB timings/plans:** run `docs/sql/perf-validation.sql` in SSMS —
   it times every hot query, checks the 7 Phase-2 indexes are actually
   seeked, lists unused indexes to drop, and surfaces missing-index
   suggestions.
2. **Real TTI:** run `backend/test/ttiBench.browser.js` (Playwright) against
   the running app for browser-level FCP/DOM/interactive times per dashboard.

## Remaining issues → exact next optimizations (in order, each justified by a measurement)

1. **Server-side pagination for `/api/admin/students`** — the single
   remaining heavy endpoint (48.6 KB, p95 696 ms @ 50 users; every admin
   page that mounts it pays it). The pattern already exists in the
   certificate list. Do this when student count grows or >10 concurrent
   admin users become normal.
2. **Certificates page fetches the full students list on mount** for the
   generate-dropdown even when the user only views the list tab — defer it
   to first activation of the Generate tab (saves 48.6 KB + ~60 ms per
   certificates-page visit).
3. Add `Cache-Control: no-store` to API proxy responses (hardening).
4. Teacher dashboard loading indicator (UX polish, not perf).
5. `src/app/middleware.ts` is inert (Next only honours `src/middleware.ts`)
   — server-side route protection isn't running. Security fix, not perf.
6. `/api/student/[...path]` proxy also drops query strings (no current
   caller passes any — latent copy of bug #2; fix when touched).

---

# Dynamic Page Sections — overhead assessment (2026-08-29)

The dynamic-sections CMS was built under one hard rule: it must not slow the
public pages down.

## Design-level guarantees

- **One request per page.** `GET /api/public/page-sections?page=<key>` is
  fetched once per page load by `DynamicSectionsProvider` and shared with
  every `<SectionSlot />` on that page. No per-section requests, no polling,
  no refetch during the session (fetch happens on mount only).
- **Backend answers from memory.** The public endpoint is served from a
  30-second in-process cache (invalidated on every admin mutation), so the
  SQL query runs at most once per 30 s per page regardless of traffic.
- **Index-backed query.** `IX_CmsPageSection_Page (PageKey, Status, Active)`
  covers the public query pattern; schedule/status filtering happens in SQL.
- **No layout cost when unused.** With zero (or non-matching) sections the
  `SectionSlot` markers render `null` — same DOM as before the feature.
- **Payload projection.** The endpoint returns only rendering fields
  (no audit/schedule columns).

## Measured (mock backend, real HTTP, seeded sample sections)

| Case | Payload | Gzip on wire | Latency |
|---|---|---|---|
| home, 2 sections (promo + event) | 1,049 B | ~574 B | ~1–8 ms |
| contact, 1 section (video) | 421 B | ~322 B | <2 ms |
| empty result (`[]`) | 2 B | ~22 B | <1 ms |
| warm cache, 30 requests avg | — | — | 0.72 ms |

Net effect on the homepage: **+1 request, <1 KB gzipped** — comparable to
the existing `/api/public/homepage` call that already happens on mount.
The single extra index adds negligible write overhead to the admin-only
CRUD path.
