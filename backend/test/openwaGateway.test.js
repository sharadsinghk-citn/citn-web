/**
 * OpenWA integration tests (node:test, no extra framework).
 *
 *   npm run test:openwa          -> unit tests (fake fetch, no network) + live tests when OpenWA is reachable
 *   OPENWA_LIVE=0 npm run test:openwa   -> unit tests only
 *
 * Live tests read backend/.env (OPENWA_BASE_URL / OPENWA_API_KEY / OPENWA_SESSION_ID) and talk to the
 * real OpenWA process. They never send a WhatsApp message: they only read state and call start/stop.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const gateway = require("../src/services/communication/openwaGateway");
const { OpenWaProvider } = require("../src/services/communication/providers");
const { CONNECTION_STATES } = require("../src/services/communication/constants");

const BASE = "http://openwa.test:2785";
const KEY = "owa_k1_test_secret_key_1234567890";
const SID = "d09497fc-3ed1-4b99-89d4-0a0fe76601ce";
const ENV = { OPENWA_ENABLED: "true", OPENWA_BASE_URL: BASE, OPENWA_API_KEY: KEY, OPENWA_SESSION_ID: SID, OPENWA_SESSION_NAME: "citn-web", OPENWA_DASHBOARD_URL: "http://openwa.test:2785/" };

/** Fake fetch that records calls and answers from a route table. */
function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, opts = {}) => {
    const u = new URL(url);
    const key = `${opts.method || "GET"} ${u.pathname}`;
    calls.push({ key, headers: opts.headers, body: opts.body, url });
    const r = routes[key];
    if (!r) return new Response(JSON.stringify({ message: `no route ${key}` }), { status: 404 });
    if (r instanceof Error) throw r;
    const { status = 200, body = null } = r;
    return new Response(body === null ? "" : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  fn.calls = calls;
  return fn;
}

const sessionPath = `/api/sessions/${SID}`;

// ---------------------------------------------------------------------------
// Unit: configuration and mapping
// ---------------------------------------------------------------------------
test("readConfig strips trailing slashes and /api, keeps dashboard URL clean", () => {
  const c = gateway.readConfig({ ...ENV, OPENWA_BASE_URL: "http://x:2785/api/" });
  assert.equal(c.baseUrl, "http://x:2785");
  assert.equal(c.dashboardUrl, "http://openwa.test:2785");
  assert.equal(c.sessionName, "citn-web");
});

test("OPENWA_ENABLED=false makes the gateway report NOT_CONFIGURED without any network call", async () => {
  const f = fakeFetch({});
  const client = new gateway.OpenWaGatewayClient(gateway.readConfig({ ...ENV, OPENWA_ENABLED: "false" }), f);
  const status = await gateway.getGatewayStatus(client);
  assert.equal(status.state, gateway.GATEWAY_STATE.NOT_CONFIGURED);
  assert.equal(status.configured, false);
  assert.equal(f.calls.length, 0);
});

test("missing session id is NOT_CONFIGURED (never guesses a session)", async () => {
  const client = new gateway.OpenWaGatewayClient(gateway.readConfig({ ...ENV, OPENWA_SESSION_ID: "" }), fakeFetch({}));
  assert.equal((await gateway.getGatewayStatus(client)).state, gateway.GATEWAY_STATE.NOT_CONFIGURED);
});

test("every OpenWA session status maps to a portal state", () => {
  const map = {
    ready: "CONNECTED",
    qr_ready: "QR_PENDING",
    created: "STOPPED",
    disconnected: "STOPPED",
    initializing: "STARTING",
    authenticating: "STARTING",
    action_required: "NEEDS_ATTENTION",
    failed: "NEEDS_ATTENTION",
    weird_new_status: "NEEDS_ATTENTION",
  };
  for (const [raw, ui] of Object.entries(map)) {
    assert.equal(gateway.toUiState({ status: raw }), ui, raw);
  }
});

test("status request is authenticated with X-API-Key and the session UUID", async () => {
  const f = fakeFetch({ [`GET ${sessionPath}`]: { body: { id: SID, name: "citn-web", status: "ready", phone: "919999999999" } } });
  const status = await gateway.getGatewayStatus(new gateway.OpenWaGatewayClient(gateway.readConfig(ENV), f));
  assert.equal(status.state, "CONNECTED");
  assert.equal(status.session.phone, "919999999999");
  assert.equal(f.calls[0].headers["X-API-Key"], KEY);
  assert.equal(f.calls[0].url, `${BASE}${sessionPath}`);
});

test("API key and server URL never appear in the status payload sent to the browser", async () => {
  // Internal (server-only) URL differs from the browser-facing dashboard URL on purpose.
  const internal = "http://openwa-internal.svc:2785";
  const cfg = gateway.readConfig({ ...ENV, OPENWA_BASE_URL: internal, OPENWA_DASHBOARD_URL: "https://wa.citn.example/" });
  const f = fakeFetch({ [`GET ${sessionPath}`]: { body: { id: SID, name: "citn-web", status: "qr_ready", lastError: null } } });
  const status = await gateway.getGatewayStatus(new gateway.OpenWaGatewayClient(cfg, f));
  const json = JSON.stringify(status);
  assert.ok(!json.includes(KEY), "api key leaked");
  assert.ok(!json.includes(internal), "server-side base url leaked");
  assert.equal(status.state, "QR_PENDING");
  assert.equal(status.dashboardUrl, "https://wa.citn.example");
});

test("bad API key -> AUTH_ERROR, unreachable server -> UNREACHABLE, unknown session -> SESSION_MISSING", async () => {
  const cfg = gateway.readConfig(ENV);
  const auth = await gateway.getGatewayStatus(new gateway.OpenWaGatewayClient(cfg, fakeFetch({ [`GET ${sessionPath}`]: { status: 401, body: { message: "bad key" } } })));
  assert.equal(auth.state, "AUTH_ERROR");

  const down = await gateway.getGatewayStatus(new gateway.OpenWaGatewayClient(cfg, fakeFetch({ [`GET ${sessionPath}`]: new TypeError("fetch failed") })));
  assert.equal(down.state, "UNREACHABLE");

  const missing = await gateway.getGatewayStatus(new gateway.OpenWaGatewayClient(cfg, fakeFetch({ [`GET ${sessionPath}`]: { status: 404, body: { message: "nope" } } })));
  assert.equal(missing.state, "SESSION_MISSING");
});

test("start / stop / logout hit the right endpoints and return the refreshed status", async () => {
  const f = fakeFetch({
    [`POST ${sessionPath}/start`]: { body: { id: SID, status: "initializing" } },
    [`POST ${sessionPath}/stop`]: { body: { id: SID, status: "disconnected" } },
    [`POST ${sessionPath}/logout`]: { body: { id: SID, status: "disconnected" } },
    [`GET ${sessionPath}`]: { body: { id: SID, name: "citn-web", status: "initializing" } },
  });
  const client = new gateway.OpenWaGatewayClient(gateway.readConfig(ENV), f);
  const started = await gateway.runSessionAction("start", client);
  assert.equal(started.state, "STARTING");
  await gateway.runSessionAction("stop", client);
  await gateway.runSessionAction("logout", client);
  const keys = f.calls.map((c) => c.key);
  assert.deepEqual(keys.filter((k) => k.startsWith("POST")), [`POST ${sessionPath}/start`, `POST ${sessionPath}/stop`, `POST ${sessionPath}/logout`]);
  await assert.rejects(() => gateway.runSessionAction("delete", client), (e) => e.code === "BAD_ACTION" && e.status === 400);
});

test("QR: not-ready (400) returns ready:false; ready QR text becomes a PNG data URL", async () => {
  const notReady = new gateway.OpenWaGatewayClient(
    gateway.readConfig(ENV),
    fakeFetch({ [`GET ${sessionPath}/qr`]: { status: 400, body: { message: "QR code is not ready yet. Please wait..." } } })
  );
  assert.deepEqual(await gateway.getGatewayQr(notReady), { ready: false, qrImage: null });

  const ready = new gateway.OpenWaGatewayClient(
    gateway.readConfig(ENV),
    fakeFetch({ [`GET ${sessionPath}/qr`]: { body: { qrCode: "2@abcdef,ghijkl,mnop==", status: "qr_ready" } } })
  );
  const qr = await gateway.getGatewayQr(ready);
  assert.equal(qr.ready, true);
  assert.match(qr.qrImage, /^data:image\/png;base64,/);
});

test("OpenWaProvider (messaging path) honours OPENWA_ENABLED=false and uses the configured URL in hints", async () => {
  const off = new OpenWaProvider({ ...ENV, OPENWA_ENABLED: "false" });
  assert.equal(off.isConfigured(), false);
  const h = await off.checkHealth();
  assert.equal(h.status, CONNECTION_STATES.DISCONNECTED);
  assert.equal(h.errorCode, "NOT_CONFIGURED");

  const on = new OpenWaProvider({ ...ENV, OPENWA_SESSION_NAME: "citn-web" });
  assert.equal(on.isConfigured(), true);
  assert.equal(on.sessionName, "citn-web");
});

// ---------------------------------------------------------------------------
// Live: talk to the real OpenWA process (skipped when it is not running)
// ---------------------------------------------------------------------------
function loadBackendEnv() {
  const file = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(file)) return {};
  const out = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const liveEnv = { ...loadBackendEnv(), ...process.env };
const live = liveEnv.OPENWA_LIVE !== "0" && liveEnv.OPENWA_BASE_URL && liveEnv.OPENWA_API_KEY && liveEnv.OPENWA_SESSION_ID;

test("LIVE: portal status reaches the real OpenWA and reports a real session state", { skip: !live && "OpenWA not configured in backend/.env" }, async () => {
  const status = await gateway.getGatewayStatus(new gateway.OpenWaGatewayClient(gateway.readConfig(liveEnv)));
  assert.notEqual(status.state, "UNREACHABLE", status.message);
  assert.notEqual(status.state, "AUTH_ERROR", status.message);
  assert.ok(status.session && status.session.id === liveEnv.OPENWA_SESSION_ID, "session should be the configured one");
  assert.ok(!JSON.stringify(status).includes(liveEnv.OPENWA_API_KEY));
});

test("LIVE: messaging adapter health check agrees with the real OpenWA", { skip: !live && "OpenWA not configured in backend/.env" }, async () => {
  const health = await new OpenWaProvider(liveEnv).checkHealth();
  assert.notEqual(health.errorCode, "OPENWA_UNREACHABLE", health.errorMessage);
  assert.notEqual(health.errorCode, "NOT_CONFIGURED");
  assert.ok(Object.values(CONNECTION_STATES).includes(health.status));
});

test("LIVE: start -> stop round trip on the configured session (no message is sent)", { skip: !live && "OpenWA not configured in backend/.env" }, async () => {
  const client = new gateway.OpenWaGatewayClient(gateway.readConfig(liveEnv));
  const started = await gateway.runSessionAction("start", client);
  assert.ok(["STARTING", "QR_PENDING", "CONNECTED", "NEEDS_ATTENTION", "STOPPED"].includes(started.state), started.state);
  const stopped = await gateway.runSessionAction("stop", client);
  assert.equal(stopped.state, "STOPPED");
});

test("messaging: inactive OpenWA session is retryable (job waits), invalid number is permanent", async () => {
  const realFetch = globalThis.fetch;
  const provider = new OpenWaProvider({ ...ENV, OPENWA_SESSION_NAME: "citn-web" });
  try {
    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: `Session '${SID}' is not active. Start the session first.`, statusCode: 400 }), { status: 400, headers: { "content-type": "application/json" } });
    const inactive = await provider.sendMessage({ phone: "+910000000000", message: "hi", idempotencyKey: "k1" });
    assert.equal(inactive.outcome, "FAILED");
    assert.equal(inactive.retryable, true);
    assert.equal(inactive.errorCode, "OPENWA_SESSION_INACTIVE");
    assert.equal(inactive.providerStateImpact, CONNECTION_STATES.DISCONNECTED);

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ message: "not a valid WhatsApp number" }), { status: 400, headers: { "content-type": "application/json" } });
    const invalid = await provider.sendMessage({ phone: "+910000000000", message: "hi", idempotencyKey: "k2" });
    assert.equal(invalid.errorCode, "INVALID_WHATSAPP_NUMBER");
    assert.equal(invalid.retryable, false);
  } finally {
    globalThis.fetch = realFetch;
  }
});
