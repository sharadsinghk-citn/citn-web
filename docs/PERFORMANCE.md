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
