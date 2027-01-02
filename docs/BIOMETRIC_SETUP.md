# Biometric Attendance (eSSL X2008): setup and operations

Scope: the eSSL X2008 at the institute is read by the CITN backend over the LAN.
Punches are stored in `institutedb` (SQL Server). Attendance is written to the existing
`dbo.StudentAttendance` table with `Source = 'BIOMETRIC'`. Teacher rows are never changed.

Hard rules that this setup keeps:
- The backend runs on `http://localhost:5000` only. Biometric does not use `api.citn.in`.
- Device port 4370 and SQL Server are never exposed to the internet.
- Students are mapped to device users only by an admin choosing the student. Names are never matched.
- No Docker.

---

## 1. Database (run once, in SSMS)

File: `docs/sql/biometric-schema.sql`

1. Take a backup of `institutedb` first (SSMS: right click `institutedb` > Tasks > Back Up...).
2. Open the file in SSMS, set the database to `institutedb`, and run it (F5).
   The script is idempotent: running it twice is safe. It does not delete data.
3. Check the result. The last query should return `SourceCol` and `AttendanceDayCol` with non-NULL values, and the tables should exist:

```sql
USE institutedb;
SELECT name FROM sys.tables WHERE name LIKE 'Biometric%' ORDER BY name;
-- Expect: BiometricDevices, BiometricRawLogs, BiometricSyncLogs, BiometricUserMapHistory, BiometricUsers
SELECT COL_LENGTH('dbo.StudentAttendance','Source') AS SourceCol,
       COL_LENGTH('dbo.StudentAttendance','AttendanceDay') AS AttendanceDayCol;
```

Rollback is manual only. The commented section at the end of the SQL file lists the statements. Run them only if you must undo the change. Data in the new tables will be lost if you drop them.

---

## 2. Backend configuration (PowerShell)

```powershell
cd E:\citn-web\backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Set these in `.env` (values shown are the current site values):

| Variable | Value | Notes |
|---|---|---|
| `BIOMETRIC_DEVICE_IP` | `192.168.29.201` | Device IP on the LAN |
| `BIOMETRIC_DEVICE_PORT` | `4370` | Device SDK port |
| `BIOMETRIC_SYNC_ENABLED` | `false` | Turn on only after manual sync works (step 5) |
| `BIOMETRIC_SYNC_INTERVAL` | `300000` | Auto-sync interval in ms (min 30000) |
| `BIOMETRIC_RECOMPUTE_DAYS` | `31` | Recent days rebuilt on each sync |
| `BIOMETRIC_LATE_AFTER` | `09:30` | Punches after this time count as late |
| `HOST` | `127.0.0.1` | Recommended. Accept connections from this PC only. |

Keep the SQL and other secrets in `.env` only. Do not commit `.env`.

Install and check:

```powershell
npm ci
npm run test:biometric
```

Expected: `# pass 19`, `# fail 0`. These tests use a fake device and fake database, so they do not need the real device.

---

## 3. Device check (read-only)

With the device on the LAN:

```powershell
node src\scripts\biometricProbe.js
```

This only reads the device. Send the output if anything fails.

---

## 4. Start the backend

```powershell
cd E:\citn-web\backend
npm start
```

You should see `Server running on http://127.0.0.1:5000` (or `0.0.0.0` if `HOST` is not set) and `Biometric auto-sync: off`.

---

## 5. First-time test order (in the admin browser page `/admin/biometric`)

Do these in order. Stop and report the exact message if a step fails.

1. **Device & Sync > Test connection.** Shows user count and punch count on the device.
2. **Device & Sync > Refresh device users.** Loads device users into CITN. Nothing is mapped yet.
3. **Users & Mapping.** For each device user, click **Map** and pick the correct student by reg. no. or name. Check the student's name and reg. no. before saving.
4. **Device & Sync > Sync now.** Expect status `SUCCESS`, or `PARTIAL` if some device users are still unmapped. PARTIAL is not an error: those punches are stored and counted once they are mapped.
5. **Attendance & Report.** Check today's rows and a date range. Compare 2-3 students with the punches on the device.
6. **Punches & Audit.** Confirm raw punches and the mapping history.
7. Run **Sync now** a second time. Expect `inserted 0`. This confirms that duplicates are not created.

After step 7 is correct, enable auto-sync:

```powershell
# in backend\.env
BIOMETRIC_SYNC_ENABLED=true
```

Restart the backend (`Ctrl+C`, then `npm start`). The log should say `Biometric auto-sync: on`.

---

## 6. Behaviour to know

- **Mapping changes apply immediately.** After a mapping is saved, all stored punches are rebuilt, so already-stored punches count for the newly mapped student. Unmapping removes that student's biometric rows for those days.
- **Each sync rebuilds the last `BIOMETRIC_RECOMPUTE_DAYS` days** from stored punches. Any day that receives new punches is also rebuilt, even if it is older than that window.
- **Duplicates are blocked** by a unique key on device, device user, and exact punch time. Re-syncing the same data inserts nothing.
- **Only one sync runs at a time.** A second request gets `SYNC_BUSY` (HTTP 409) and should be retried in a minute. Auto-sync skips a tick while a sync is running.
- **Failed syncs are logged** in `BiometricSyncLogs` with the error message. The device may be offline. The next sync retries everything.
- **Timezone:** the device clock must show IST. Check punch times in step 5 against the device screen.

---

## 7. Security checklist

- Windows Firewall: do not create any inbound rule for port 4370 or for SQL Server (1433). The device only needs to be reachable from this PC.
- Router/NAT: do not forward port 4370, 1433 or 5000 to the internet.
- `HOST=127.0.0.1` keeps port 5000 off the LAN. Cloudflare Tunnel still reaches the app because it connects from the same PC. Check that the public site still loads after setting this.
- The admin routes (`/api/admin/biometric/...`) require an admin login.

---

## 8. Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Test connection fails (TIMEOUT) | PC and device not on the same LAN, wrong IP, or device port changed. Ping the IP. Run the probe. |
| Test connection works, but Sync says FAILED with a device message | The device firmware may differ from the SDK. Send the error text. |
| `Invalid object name 'dbo.Biometric...'` | Step 1 (SQL schema) was not run on `institutedb`. |
| Sync PARTIAL after mapping | Some device users are still unmapped. Map them and sync again. |
| Mapped student shows no attendance | Check the student's mapping on the Users page. Check the punches exist in Punches & Audit for the same day. |
| `SYNC_BUSY` | Another sync is running. Wait one minute. |
| Times are off by hours | Device clock or `BIOMETRIC_LATE_AFTER` is wrong. |

---

## 9. Known effects on existing screens

Biometric rows are stored in `StudentAttendance`, the same table teacher attendance uses. Existing screens that read this table will include biometric rows. These are the places (no code changed):
- `studentController.js` (student attendance)
- `report.js` (attendance check)
- `routes/students.js` (attendance summary)
- `recipientEligibilityEngine.js` (last-attendance logic for communication targeting)

Review these after the first real sync to confirm the numbers look right.
