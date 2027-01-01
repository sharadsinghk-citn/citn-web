# OpenWA WhatsApp Gateway for CITN (no Docker)

OpenWA is bundled in this repo at [`openwa/`](../openwa) (source from
`sharadsinghk-citn/OpenWA`, Docker files removed). It runs as a normal Node.js process next to
the CITN backend. The CITN admin portal manages its WhatsApp session, and the backend talks to it
server-to-server with a session-scoped key.

```
Admin browser ──► CITN frontend (Communications › Overview)
                    │  /api/admin/communication/openwa/*   (JWT admin)
                    ▼
               CITN backend ── X-API-Key (server-only) ──► OpenWA API  :2785
               (messaging + status)                         │  Baileys engine (no Chromium)
                                                            ▼
                                                   WhatsApp (QR-linked account)
Admin browser ──► "Open full OpenWA dashboard" (OPENWA_DASHBOARD_URL, separate login)
```

## 1. Run OpenWA (no Docker)

Requirements: Node.js `>= 22.19`. On Linux, glibc `>= 2.34` (for the `better-sqlite3` prebuild).

```bash
cd openwa
./run-local.sh start     # creates openwa/.env, npm ci, builds API + dashboard, starts in background
# Windows: run-local.bat (foreground, its own window)
./run-local.sh status    # readiness check
./run-local.sh stop
```

- Dashboard and API: `http://127.0.0.1:2785`
- Bootstrap admin key: `openwa/data/.api-key` (printed once in `openwa/data/openwa.log` on first boot)
- The engine is Baileys (WebSocket, no Chromium). Data lives in `openwa/data/` (SQLite).
- `openwa/.env` and `openwa/data/` are git-ignored. Never commit them.

## 2. Connect OpenWA to the CITN backend

Run the OpenWA setup script. It creates a session named `citn-web`, creates a key scoped to that
one session, and writes only the OpenWA keys into `backend/.env` (mode `0600`):

```bash
cd openwa
node scripts/citn-web-setup.mjs --citn-web-dir .. --openwa-url http://127.0.0.1:2785 --admin-key-file data/.api-key
```

Then set, in `backend/.env` (already written by the script, except the dashboard URL):

| Variable | Purpose |
| :--- | :--- |
| `OPENWA_ENABLED` | `true` to use the gateway (`false` turns it off) |
| `OPENWA_BASE_URL` | Server-side URL of OpenWA (never sent to the browser) |
| `OPENWA_API_KEY` | Session-scoped operator key (server only) |
| `OPENWA_SESSION_ID` | UUID of the `citn-web` session |
| `OPENWA_SESSION_NAME` | `citn-web` |
| `OPENWA_TIMEOUT_MS` | Request timeout, default `20000` |
| `OPENWA_DASHBOARD_URL` | URL the **admin's browser** uses for the OpenWA dashboard link |

Restart the CITN backend after changing `backend/.env`.

## 3. Pair the WhatsApp account (from the CITN portal)

1. Open **Admin → Communications → Overview**. The **OpenWA WhatsApp Gateway** panel shows the live state.
2. Click **Start session**. When OpenWA needs a scan, the QR code appears in the panel and refreshes
   automatically.
3. On the phone, open WhatsApp → Linked devices → Link a device, and scan the code.
4. The state changes to **Connected** and the linked number is shown.

Also available from the panel: **Stop session**, **Log out & unlink** (a new scan is then needed),
and **Open full OpenWA dashboard** (opens in a new tab, where the full OpenWA admin UI is available).

The panel talks only to `/api/admin/communication/openwa/*`. The CITN backend proxies those calls to
OpenWA, so the API key never reaches the browser:

| Method | Route | Action |
| :--- | :--- | :--- |
| GET | `/api/admin/communication/openwa/status` | Session state, linked number, last error |
| GET | `/api/admin/communication/openwa/qr` | QR as a PNG data URL (only while pairing) |
| POST | `/api/admin/communication/openwa/session/start` | Start the session |
| POST | `/api/admin/communication/openwa/session/stop` | Stop the session |
| POST | `/api/admin/communication/openwa/session/logout` | Log out and unlink |

## 4. How messages flow

- Messages go from the CITN backend through the existing `OpenWaProvider`. It calls
  `/api/messages/sendText` and `/health`, and OpenWA maps those legacy URLs to its
  `citn-web` compatibility routes. No provider change is needed on the citn side.
- If the session is stopped or not linked, the send fails with `OPENWA_SESSION_INACTIVE`, which is
  **retryable**. The queue job waits or uses the configured SMS fallback. It is not marked as a
  permanently failed number.
- An invalid WhatsApp number is still a permanent failure (`INVALID_WHATSAPP_NUMBER`).
- A timeout after transmit is still `AMBIGUOUS`, so a message is never sent twice.

## 4b. Production: citn.in + api.citn.in (Cloudflare Tunnel, Windows)

Topology on the CITN machine (`E:\citn-web`):

```
citn.in (frontend, hosted) ──► Next.js server proxy ──► https://api.citn.in ──(tunnel)──► backend :5000
                                                                                           │ 127.0.0.1:2785
Admin browser ──────────────────────────────────────────────► https://openwa.citn.in ──(tunnel)──► OpenWA :2785 (dashboard)
```

The frontend needs no change: `/api/admin/communication/*` on citn.in is proxied to `BACKEND_URL`
(`https://api.citn.in`), and the backend reaches OpenWA on loopback. The browser only needs the
OpenWA dashboard hostname.

1. **`openwa/.env`** (created from `.env.local.example`): `TRUSTED_PROXIES=127.0.0.1/32,::1`,
   `BIND_HOST=127.0.0.1`, `BASE_URL=https://openwa.citn.in`.
2. **`backend/.env`**: `OPENWA_BASE_URL=http://127.0.0.1:2785` (server-to-server, no tunnel) and
   `OPENWA_DASHBOARD_URL=https://openwa.citn.in`.
3. **Cloudflare Tunnel**: add an ingress rule for the dashboard hostname, then create its DNS record:
   ```yaml
   # %USERPROFILE%\.cloudflared\config.yml
   tunnel: <your-citn-api-tunnel-uuid>
   credentials-file: C:\Users\<you>\.cloudflared\<uuid>.json
   ingress:
     - hostname: api.citn.in
       service: http://localhost:5000
     - hostname: openwa.citn.in
       service: http://127.0.0.1:2785
     - service: http_status:404
   ```
   ```bat
   cloudflared tunnel route dns citn-api openwa.citn.in
   ```
   If the tunnel is managed from the Zero Trust dashboard instead, add a public hostname
   `openwa.citn.in` → `HTTP` → `127.0.0.1:2785` there.
4. **Protect the dashboard hostname.** The OpenWA dashboard and API are protected by an API key,
   but put a Cloudflare Access policy on `openwa.citn.in` (only the admin emails) as well.
5. **Start everything**: `start-backend-online.bat` now also opens an **OpenWA Gateway** window
   (`openwa\run-local.bat`), then the backend, worker and tunnel. `stop-backend-online.bat` stops
   all Node processes, including OpenWA.
6. **Pair the WhatsApp number** from citn.in: **Communications → Overview → OpenWA WhatsApp
   Gateway → Start session**, then scan the QR.

Check from outside: `https://openwa.citn.in/api/health/ready` should return `{"status":"ok",...}`
once the tunnel and OpenWA are running.

## 5. Tests

```bash
cd backend
npm run test:openwa     # 14 tests: unit (fake OpenWA) + live (real OpenWA from backend/.env)
```

The live tests only read state and run `start` and `stop` on the `citn-web` session. They never
send a WhatsApp message.

## 6. Limits to know

- WhatsApp must be reachable from the machine running OpenWA (its WebSocket to WhatsApp servers).
  Without internet access there is no QR code. The API, dashboard and portal integration all still
  work and can be verified.
- Run only one OpenWA per WhatsApp account. Do not run a second copy of the same `citn-web` session.
- The upstream OpenWA source still contains an optional Docker-orchestration module. It is disabled
  unless `DOCKER_HOST` or `DOCKER_ALLOW_LOCAL_SOCKET` is set, and nothing in this setup needs Docker.
