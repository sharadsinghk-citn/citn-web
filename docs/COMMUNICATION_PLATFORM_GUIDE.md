# CITN Communication, Notification, Bulk Messaging, Fee Reminder & Automated Messaging Platform Guide

## 1. Architecture Overview

The CITN Communication Platform extends the existing **CITN Institute Management System** (`Express 5 + Microsoft SQL Server 2025 + Next.js 16`) with an enterprise-grade, fault-tolerant messaging and automation layer:

- **Database & Queue Persistence**: 100% backed by the existing Microsoft SQL Server 2025 connection pool (`backend/src/config/db.js`). No external Redis, MongoDB, or PostgreSQL dependencies.
- **Standalone Persistent Worker**: `backend/src/worker/notificationWorker.js` runs as an independent OS/PM2 Node.js process (`npm run worker`), completely decoupled from Next.js serverless/request-bound timeouts.
- **Self-Hosted OpenWA WhatsApp Gateway Adapter**: Connects to `wa-automate-nodejs` (`OPENWA_BASE_URL`) with strict conservative pacing, operational hour windows, HTTP 429 rate-limit auto-pause, and circuit breaker protection.
- **TextBee Android SIM SMS Gateway Adapter**: Connects to TextBee (`TEXTBEE_API_URL`, `TEXTBEE_DEVICE_ID`, `TEXTBEE_API_KEY`) with GSM-7 / UCS-2 multi-segment estimation and SIM carrier pacing.
- **Consent-Aware Automatic Fallback Matrix**: Evaluates `OPENWA <-> TEXTBEE` fallback per purpose category while honoring recipient channel consent and preventing duplicate delivery via `NotificationEventId` + `IdempotencyKey`.

---

## 2. Database Schema (Microsoft SQL Server 2025)

All 10 communication tables are created idempotently on server/worker startup by `backend/src/scripts/ensureCommunicationSchema.js` or manually via `docs/sql/communication-schema.sql` (`npm run migrate:comm`):

| Table | Purpose |
| :--- | :--- |
| `dbo.CommSystemSettings` | JSON-structured runtime configuration (rate limits, fallback matrix, circuit breakers, fee grace/cooldown windows). |
| `dbo.CommGatewayHealth` | Live 5-component telemetry (`SQL_SERVER`, `OPENWA`, `TEXTBEE`, `WORKER`, `INTERNAL_API`) + circuit breaker states (`CLOSED`, `OPEN`, `HALF_OPEN`). |
| `dbo.MessageTemplates` | Reusable WhatsApp/SMS templates with `{{placeholder}}` variables and 12 seeded CITN system templates. |
| `dbo.CommunicationPreferences` | Per-phone & per-role (`STUDENT` / `PARENT`) channel consent, purpose opt-ins, global DND opt-out, and admin classification overrides. |
| `dbo.Campaigns` | Lifecycle state machine (`DRAFT`, `READY`, `SCHEDULED`, `QUEUED`, `RUNNING`, `PAUSED`, `DEGRADED`, `COMPLETED`, `COMPLETED_WITH_ERRORS`, `CANCELLED`, `FAILED`). |
| `dbo.CampaignRecipients` | Pre-dispatch recipient manifest recording `ELIGIBLE`, `EXCLUDED`, and `NEEDS_REVIEW` audit reasons. |
| `dbo.FeeReminderRuns` | Monthly fee eligibility snapshots, pending approval staging, and linked campaign references. |
| `dbo.NotificationQueue` | Smart transactional queue with atomic `UPDLOCK, READPAST, ROWLOCK` claiming, worker lock expiry (`LockExpiresAt`), retry backoff, fallback links, and `IdempotencyKey` uniqueness. |
| `dbo.NotificationLogs` | Immutable per-attempt HTTP/provider audit log (`LatencyMs`, `HttpStatus`, `Outcome`, `ProviderMessageId`). |
| `dbo.CommunicationAuditLogs` | Administrative audit trail for campaigns, settings changes, manual reconciliations, and opt-outs. |

---

## 3. Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure:

```env
# Existing SQL Server & Auth
DB_SERVER=127.0.0.1
DB_PORT=1433
DB_NAME=CITNDB
DB_USER=citn_app
DB_PASSWORD=your_strong_password
JWT_SECRET=your_jwt_secret

# Self-Hosted OpenWA (wa-automate-nodejs)
OPENWA_BASE_URL=http://127.0.0.1:8002
OPENWA_API_KEY=your_openwa_secret_key
OPENWA_SESSION_NAME=citn-primary
OPENWA_TIMEOUT_MS=15000

# TextBee Android SMS Gateway
TEXTBEE_API_URL=https://api.textbee.dev/api/v1
TEXTBEE_DEVICE_ID=your_android_device_id
TEXTBEE_API_KEY=your_textbee_api_key
TEXTBEE_TIMEOUT_MS=15000

# Worker Process Tuning
COMM_WORKER_POLL_MS=3000
COMM_WORKER_LOCK_TIMEOUT_SEC=180
```

---

## 4. Gateway Setup & Deployment

### A. OpenWA WhatsApp Gateway Setup (bundled in `openwa/`, no Docker)
> The gateway ships in this repo. Follow [OPENWA_NO_DOCKER.md](./OPENWA_NO_DOCKER.md): run `openwa/run-local.sh start`, run the setup script, then pair the number from **Communications › Overview › OpenWA WhatsApp Gateway**.

Legacy steps (kept for reference):
1. Run the OpenWA HTTP server on the institute host or dedicated VM:
   ```bash
   npx @open-wa/wa-automate --port 8002 --key your_openwa_secret_key --session-id citn-primary -w
   ```
2. Scan the QR code once with the official CITN WhatsApp phone.
3. Verify connectivity in **Admin Panel → Communications → Overview & Health → Run Live Health Probe**.
4. **Anti-Ban Best Practices**:
   - Keep WhatsApp batch size conservative (`5` messages/batch, `15s` inter-message delay, `60s` batch cooldown).
   - Keep operational hours enabled (`08:00` – `21:00 Asia/Kolkata`).
   - If OpenWA returns HTTP `429` (`RATE_LIMITED`), the worker automatically pauses the active campaign and opens the circuit breaker.

### B. TextBee Android SMS Gateway Setup
1. Install the **TextBee** app on the dedicated CITN Android phone with an active Indian SIM plan.
2. Generate an API Key and copy the `Device ID` + `API Key` into `backend/.env`.
3. Keep battery optimization disabled for TextBee on the Android handset and keep the handset connected to Wi-Fi/mobile data and power.
4. Keep SMS text concise and GSM-7 encoded where possible (`160` chars per single SMS; Unicode emojis/Devanagari switch to UCS-2 `70`/`67` chars per segment). The built-in SMS Segment Analyzer warns before dispatch.

### C. Starting Backend API + Standalone Notification Worker

#### Option 1: PM2 Production Deployment (Recommended)
```bash
cd backend
npm run migrate:comm
npx pm2 start ecosystem.config.cjs
npx pm2 status
```
`ecosystem.config.cjs` launches both `citn-api` and `citn-notification-worker` with automatic crash restart and separate log streams. Also compatible with `safeshutsown.ps1`.

#### Option 2: Windows Batch Startup
Run `start-backend-online.bat` from the repository root—it automatically starts the Express API, the standalone CITN Notification Worker window, and Cloudflare Tunnel.

#### Option 3: Manual Development Terminals
```bash
# Terminal 1: Backend API
cd backend && npm run dev

# Terminal 2: Standalone Notification Worker
cd backend && npm run worker

# Terminal 3: Next.js Frontend
cd frontend && npm run dev
```

---

## 5. Failure, Recovery & Operational Runbook

1. **SQL Server Temporary Outage**:
   - Student registration and campaign creation return `HTTP 503 Service Unavailable` cleanly (zero half-created records).
   - `NotificationWorker` enters exponential backoff (`2s -> 4s -> ... -> 60s`) without crashing. When SQL Server reconnects, the worker automatically runs `recoverExpiredLocksAndScheduledCampaigns()`, releasing expired locks and promoting due scheduled campaigns.
2. **Gateway Offline During Student Registration**:
   - Student registration **still succeeds** in a single SQL transaction; the 4 registration notification jobs (`Student WA`, `Student SMS`, `Parent WA`, `Parent SMS`) remain safely in `dbo.NotificationQueue` as `PENDING` and are dispatched automatically once the gateway or configured fallback channel is online.
3. **Ambiguous Post-Transmit Timeouts (`AMBIGUOUS`)**:
   - If a socket times out *after* the HTTP payload was transmitted to OpenWA/TextBee, the worker marks the job `AMBIGUOUS` and **never** auto-retries or triggers a duplicate fallback.
   - Admins inspect `AMBIGUOUS` items under **Communications → Smart Queue & Logs** and click **Confirm Sent** or **Re-Queue** after checking the device.
4. **Pre-Dispatch Fee Payment Reconciliation**:
   - Every `FEE_REMINDER` job re-queries `dbo.StudentCourse` vs `dbo.StudentCourseFees` immediately before calling OpenWA/TextBee. If the student paid or was deactivated while the job waited in the queue, the job transitions to `SKIPPED_RECONCILED` without sending an erroneous reminder.

---

## 6. Automated Verification Commands

```bash
# Run the 32-scenario Communication Platform automated suite (100% mocked providers, zero real messages)
cd backend && npm run test:comm

# Run existing Certificate Flow regression smoke suite
cd backend && npm run test

# Verify Next.js TypeScript + Production Build
cd frontend && npm run build
```
