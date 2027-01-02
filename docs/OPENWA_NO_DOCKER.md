# OpenWA WhatsApp Gateway for CITN: no Docker, Supabase Postgres

This is the single setup guide for the OpenWA WhatsApp gateway that runs next to the CITN portal.
It uses **no Docker**, **no Chromium**, and **no Visual Studio**. The database is **Supabase Postgres**.

```
citn.in (frontend) ─► https://api.citn.in (Cloudflare Tunnel) ─► CITN backend :5000
                                                                      │  127.0.0.1:2785 (server to server)
                                                                      ▼
Admin browser ─► https://openwa.citn.in (Cloudflare Tunnel) ─► OpenWA :2785 ─► Supabase Postgres (schema "openwa")
```

Source: `openwa/` in this repository (vendored from `sharadsinghk-citn/OpenWA`, v0.43.1, Docker files removed).

---

## 0. What you need (one time)

| Item | Why | Check |
|---|---|---|
| Node.js **22.19 or newer** (22 LTS) | OpenWA runtime | `node -v` shows `v22.x` |
| Supabase project | Database for OpenWA | Dashboard opens, project is **Active** |
| Supabase **Session pooler** connection details | Host, user, password | See step 2 below |
| Internet access | WhatsApp servers, Supabase | Browser opens `https://web.whatsapp.com` |

Install Node 22 LTS from https://nodejs.org (Windows `.msi`). Leave "Automatically install the necessary tools" **unchecked**.
Open a **new** terminal after installing and confirm `node -v`.

> If you use nvm/fnm, run `fnm install 22` and `fnm use 22` in the same terminal before you start.

---

## 1. Supabase: create the schema (one time)

1. In Supabase, open **SQL Editor** and run:
   ```sql
   CREATE SCHEMA IF NOT EXISTS openwa;
   ```
   OpenWA keeps its tables in this schema, so they stay out of Supabase's public API.
2. Get the connection details: **Project Settings → Database → Connection string → Session pooler**.
   - Host looks like `aws-0-<region>.pooler.supabase.com`
   - Port `5432`
   - User looks like `postgres.<project-ref>`
   - Password is the database password you set when creating the project (reset it there if you lost it)
3. Keep these values private. Do not paste them into chat or commit them.

---

## 2. Configure OpenWA

The first start creates `openwa\.env` from `openwa\.env.supabase.example`. Open `openwa\.env` in Notepad and set:

```
DATABASE_HOST=aws-0-<region>.pooler.supabase.com
DATABASE_USERNAME=postgres.<project-ref>
DATABASE_PASSWORD=<your database password>
```

Everything else is already set: Postgres for data and main, schema `openwa`, SSL on, synchronize off,
Baileys engine, loopback bind, and the Cloudflare proxy settings.

Until these values are real, the start script stops and tells you what to change.

---

## 3. Run OpenWA

### Windows (recommended)

```bat
cd E:\citn-web\openwa
run-local.bat
```

The first run takes a few minutes: it installs dependencies (`npm ci`), builds the server and the
dashboard, runs the preflight check, and starts OpenWA in its own window. Keep that window open.

### Linux / macOS / WSL

```bash
cd openwa
./run-local.sh start     # start in background and wait until ready
./run-local.sh status    # readiness check
./run-local.sh stop
```

### What the preflight checks

`npm run preflight` runs automatically before every start. It checks, in plain words:

- Node version (22.19+)
- dependencies, build output, dashboard build
- every database value is filled in (no `REPLACE_ME` left)
- `DATABASE_SSL=true` for a remote host, `DATABASE_SYNCHRONIZE=false`, and a valid schema name
- the database host is reachable on the network

A failed check prints `FAIL` lines with the fix. Nothing is started.

### Verify

- Local dashboard: http://127.0.0.1:2785
- Health: http://127.0.0.1:2785/api/health/ready should show `"status":"ok"` for `mainDatabase` and `dataDatabase`.
- Admin API key: `openwa\data\.api-key`. Treat it like a password.

---

## 4. Connect OpenWA to the CITN backend

Run the setup script once. It creates the `citn-web` session in OpenWA and writes the CITN backend settings:

```bat
cd E:\citn-web\openwa
npm run setup:citn-web -- --citn-web-dir E:\citn-web --openwa-url http://127.0.0.1:2785 --admin-key-file data\.api-key
```

This writes `backend\.env` (mode 0600, git-ignored) with `OPENWA_BASE_URL`, `OPENWA_API_KEY`,
`OPENWA_SESSION_ID`, and `OPENWA_SESSION_NAME`. Restart the CITN backend after it runs.

The backend talks to OpenWA over `X-API-Key` on the server side. The key never reaches the browser.

---

## 5. Pair the WhatsApp number

1. Open the CITN admin portal: **Communications → Overview → OpenWA WhatsApp Gateway**.
2. Click **Start session**, then scan the QR code with WhatsApp on the phone
   (**Settings → Linked devices → Link a device**).
3. The panel shows **connected** when it is done. Pairing needs internet access from this machine.

If the QR does not appear, check `openwa\data\openwa.log` for the last lines and confirm the internet connection.

---

## 6. Production: citn.in and api.citn.in (Cloudflare Tunnel, Windows)

1. **`openwa\.env`**: `TRUSTED_PROXIES=127.0.0.1/32,::1`, `BIND_HOST=127.0.0.1`,
   `BASE_URL=https://openwa.citn.in`. (The template already has these.)
2. **`backend\.env`**: `OPENWA_BASE_URL=http://127.0.0.1:2785` (server to server, no tunnel) and
   `OPENWA_DASHBOARD_URL=https://openwa.citn.in`.
3. **Cloudflare Tunnel ingress**: add the dashboard hostname next to the API hostname:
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
   Then create the DNS record: `cloudflared tunnel route dns <tunnel-name> openwa.citn.in`.
   If the tunnel is managed from the Zero Trust dashboard, add a public hostname `openwa.citn.in`,
   service `HTTP`, URL `127.0.0.1:2785`.
4. **Protect the dashboard hostname** with a Cloudflare Access policy that allows only admin emails.
   The API key protects the API, but Access is the second lock.
5. **Start everything**: `start-backend-online.bat` opens the **OpenWA Gateway** window first, then the
   backend, worker and tunnel. `stop-backend-online.bat` stops all Node processes, including OpenWA.
6. **Check from outside**: `https://openwa.citn.in/api/health/ready` should return `"status":"ok"`
   once the tunnel and OpenWA are running.

---

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| `Node.js 22.19+ is required` | Install Node 22 LTS, open a **new** terminal, run `node -v`. |
| `STOP: Open openwa\.env ... REPLACE_ME` | Fill `DATABASE_HOST`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` from Supabase. |
| `Cannot reach <host>:5432 (ENOTFOUND)` | The host was copied wrong. Copy it again from Supabase **Connect → Session pooler**. |
| `Cannot reach ... (ETIMEDOUT)` | Check internet and firewall. Try port `6543` (Transaction pooler) only if your project uses it. |
| Password authentication failed | Reset the database password in Supabase, update `DATABASE_PASSWORD`, run again. |
| `schema "openwa" does not exist` | Run step 1 (`CREATE SCHEMA IF NOT EXISTS openwa;`). |
| SSL or certificate error | Keep `DATABASE_SSL=true`. Only if your network intercepts TLS, set `DATABASE_SSL_REJECT_UNAUTHORIZED=false` temporarily. |
| Dashboard page is blank | Run `npm run dashboard:build`, then start again. |
| Port 2785 already in use | Another OpenWA is running. Use `run-local.bat`'s window, or `run-local.sh stop`. |
| `npm ci` fails with a native module error | This setup has no native build step. Delete `openwa\node_modules`, run `npm ci` again, and send the last 30 lines if it still fails. |

---

## 8. Limits and notes

- **Privacy:** with Supabase, WhatsApp message data, phone numbers and webhook payloads are stored on
  Supabase servers, outside this machine. Decide that with the institute's data policy.
- **Supabase free projects** can pause after inactivity. A paused project stops OpenWA until it is resumed.
- **Backups:** Supabase backups follow your Supabase plan. Keep `openwa\data\.api-key` and `openwa\.env` in a
  safe place, because they are not in the database.
- **Tests:** `npm run test:openwa` in `backend/` covers the CITN gateway code (14 tests, no live device or WhatsApp needed).
