/**
 * Server-side OpenWA session manager for the CITN admin portal.
 *
 * OpenWA (the self-hosted WhatsApp gateway in `openwa/` at the repo root) runs as its own
 * process with its own dashboard. This module lets the CITN admin portal:
 *   - read the health/state of the WhatsApp session that citn-web sends through,
 *   - start / stop / log out that session,
 *   - fetch the QR code (rendered to a PNG data URL here, so the API key never reaches the browser).
 *
 * Every call is made from the citn-web SERVER using OPENWA_BASE_URL + OPENWA_API_KEY, which are
 * the same scoped credentials the messaging provider uses. Nothing in this module is exposed to
 * browser code except the sanitized status objects returned below.
 */

const QRCode = require("qrcode");

const DEFAULT_TIMEOUT_MS = 20000;

/** OpenWA session statuses (see openwa/src/modules/session/entities/session.entity.ts). */
const OPENWA_SESSION_STATUS = Object.freeze({
  CREATED: "created",
  INITIALIZING: "initializing",
  QR_READY: "qr_ready",
  AUTHENTICATING: "authenticating",
  READY: "ready",
  DISCONNECTED: "disconnected",
  ACTION_REQUIRED: "action_required",
  FAILED: "failed",
});

/** UI-facing state for the portal (kept small and stable). */
const GATEWAY_STATE = Object.freeze({
  NOT_CONFIGURED: "NOT_CONFIGURED",
  UNREACHABLE: "UNREACHABLE",
  AUTH_ERROR: "AUTH_ERROR",
  SESSION_MISSING: "SESSION_MISSING",
  STOPPED: "STOPPED",
  STARTING: "STARTING",
  QR_PENDING: "QR_PENDING",
  CONNECTED: "CONNECTED",
  NEEDS_ATTENTION: "NEEDS_ATTENTION",
});

const ALLOWED_ACTIONS = Object.freeze(["start", "stop", "logout"]);

function readConfig(env = process.env) {
  const baseUrl = String(env.OPENWA_BASE_URL || "").trim().replace(/\/+$/, "").replace(/\/api$/, "");
  const enabled = String(env.OPENWA_ENABLED ?? "true").trim().toLowerCase() !== "false";
  const timeoutMs = Number(env.OPENWA_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;
  return {
    enabled,
    baseUrl,
    apiKey: String(env.OPENWA_API_KEY || "").trim(),
    sessionId: String(env.OPENWA_SESSION_ID || "").trim(),
    sessionName: String(env.OPENWA_SESSION_NAME || "citn-web").trim(),
    timeoutMs,
    // Browser-reachable address of the OpenWA dashboard. Kept separate from OPENWA_BASE_URL because
    // the server-side URL (e.g. a Docker-internal host) is usually not reachable from an admin's browser.
    dashboardUrl: String(env.OPENWA_DASHBOARD_URL || "").trim().replace(/\/+$/, "") || null,
  };
}

function isConfigured(config) {
  return config.enabled && Boolean(config.baseUrl && config.apiKey && config.sessionId);
}

class OpenWaGatewayError extends Error {
  constructor(message, { status = 502, code = "OPENWA_ERROR" } = {}) {
    super(message);
    this.name = "OpenWaGatewayError";
    this.status = status;
    this.code = code;
  }
}

class OpenWaGatewayClient {
  constructor(config = readConfig(), fetchImpl = globalThis.fetch) {
    this.config = config;
    this.fetch = fetchImpl;
  }

  async request(method, path, body) {
    if (!isConfigured(this.config)) {
      throw new OpenWaGatewayError("OpenWA is not configured (OPENWA_ENABLED, OPENWA_BASE_URL, OPENWA_API_KEY, OPENWA_SESSION_ID)", {
        status: 503,
        code: "NOT_CONFIGURED",
      });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.config.timeoutMs);
    let res;
    try {
      res = await this.fetch(`${this.config.baseUrl}${path}`, {
        method,
        headers: {
          "X-API-Key": this.config.apiKey,
          Accept: "application/json",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (err) {
      const timedOut = err?.name === "AbortError";
      throw new OpenWaGatewayError(
        timedOut ? "OpenWA did not respond in time" : `OpenWA is unreachable (${err?.cause?.code || err?.message || "network error"})`,
        { status: 503, code: timedOut ? "OPENWA_TIMEOUT" : "OPENWA_UNREACHABLE" }
      );
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const message = json?.message || `OpenWA returned HTTP ${res.status}`;
      const status = res.status === 401 || res.status === 403 ? 502 : res.status === 404 ? 404 : res.status === 400 ? 400 : 502;
      throw new OpenWaGatewayError(Array.isArray(message) ? message.join("; ") : String(message), {
        status,
        code: res.status === 401 || res.status === 403 ? "OPENWA_AUTH_REJECTED" : `OPENWA_HTTP_${res.status}`,
      });
    }
    return json;
  }

  sessionPath(suffix = "") {
    return `/api/sessions/${encodeURIComponent(this.config.sessionId)}${suffix}`;
  }

  getSession() {
    return this.request("GET", this.sessionPath());
  }

  startSession() {
    return this.request("POST", this.sessionPath("/start"), {});
  }

  stopSession() {
    return this.request("POST", this.sessionPath("/stop"), {});
  }

  logoutSession() {
    return this.request("POST", this.sessionPath("/logout"), {});
  }

  /** Returns the raw QR text, or null when OpenWA has no QR to show yet. */
  async getQrText() {
    try {
      const body = await this.request("GET", this.sessionPath("/qr"));
      return typeof body?.qrCode === "string" && body.qrCode ? body.qrCode : null;
    } catch (err) {
      // OpenWA answers 400 "QR code is not ready yet" / "Session is not started" while there is no QR.
      if (err instanceof OpenWaGatewayError && err.status === 400) return null;
      throw err;
    }
  }
}

function toUiState(session) {
  const raw = String(session?.status || "").toLowerCase();
  switch (raw) {
    case OPENWA_SESSION_STATUS.READY:
      return GATEWAY_STATE.CONNECTED;
    case OPENWA_SESSION_STATUS.QR_READY:
      return GATEWAY_STATE.QR_PENDING;
    case OPENWA_SESSION_STATUS.CREATED:
    case OPENWA_SESSION_STATUS.DISCONNECTED:
      return GATEWAY_STATE.STOPPED;
    case OPENWA_SESSION_STATUS.INITIALIZING:
    case OPENWA_SESSION_STATUS.AUTHENTICATING:
      return GATEWAY_STATE.STARTING;
    case OPENWA_SESSION_STATUS.ACTION_REQUIRED:
    case OPENWA_SESSION_STATUS.FAILED:
    default:
      return GATEWAY_STATE.NEEDS_ATTENTION;
  }
}

function sanitizeSession(session) {
  if (!session || typeof session !== "object") return null;
  return {
    id: session.id ?? null,
    name: session.name ?? null,
    status: session.status ?? null,
    phone: session.phone ?? null,
    pushName: session.pushName ?? null,
    connectedAt: session.connectedAt ?? null,
    lastActive: session.lastActive ?? null,
    lastError: session.lastError ?? null,
    restriction: session.restriction ?? null,
  };
}

/** Status for the admin panel. Never includes the API key or the raw OpenWA URL. */
async function getGatewayStatus(client = new OpenWaGatewayClient()) {
  const { config } = client;
  const base = {
    configured: isConfigured(config),
    sessionName: config.sessionName,
    dashboardUrl: config.dashboardUrl,
    checkedAt: new Date().toISOString(),
  };
  if (!base.configured) {
    return { ...base, state: GATEWAY_STATE.NOT_CONFIGURED, session: null, message: "Set OPENWA_ENABLED, OPENWA_BASE_URL, OPENWA_API_KEY and OPENWA_SESSION_ID in backend/.env" };
  }
  try {
    const session = await client.getSession();
    const state = toUiState(session);
    return {
      ...base,
      state,
      session: sanitizeSession(session),
      message: state === GATEWAY_STATE.QR_PENDING ? "Scan the QR code with the WhatsApp account owner's phone" : null,
    };
  } catch (err) {
    if (err instanceof OpenWaGatewayError && err.code === "OPENWA_AUTH_REJECTED") {
      return { ...base, state: GATEWAY_STATE.AUTH_ERROR, session: null, message: "OpenWA rejected OPENWA_API_KEY" };
    }
    if (err instanceof OpenWaGatewayError && err.status === 404) {
      return { ...base, state: GATEWAY_STATE.SESSION_MISSING, session: null, message: "OPENWA_SESSION_ID does not exist on this OpenWA" };
    }
    if (err instanceof OpenWaGatewayError && (err.code === "OPENWA_UNREACHABLE" || err.code === "OPENWA_TIMEOUT")) {
      return { ...base, state: GATEWAY_STATE.UNREACHABLE, session: null, message: err.message };
    }
    return { ...base, state: GATEWAY_STATE.NEEDS_ATTENTION, session: null, message: err.message };
  }
}

/** Run a lifecycle action and return the fresh status. */
async function runSessionAction(action, client = new OpenWaGatewayClient()) {
  if (!ALLOWED_ACTIONS.includes(action)) {
    throw new OpenWaGatewayError(`Unsupported OpenWA action: ${action}`, { status: 400, code: "BAD_ACTION" });
  }
  if (action === "start") await client.startSession();
  else if (action === "stop") await client.stopSession();
  else await client.logoutSession();
  return getGatewayStatus(client);
}

/** QR as a PNG data URL, or null when not ready. */
async function getGatewayQr(client = new OpenWaGatewayClient()) {
  const text = await client.getQrText();
  if (!text) return { ready: false, qrImage: null };
  const qrImage = await QRCode.toDataURL(text, { margin: 1, width: 280, errorCorrectionLevel: "M" });
  return { ready: true, qrImage };
}

module.exports = {
  GATEWAY_STATE,
  OPENWA_SESSION_STATUS,
  ALLOWED_ACTIONS,
  OpenWaGatewayClient,
  OpenWaGatewayError,
  readConfig,
  isConfigured,
  toUiState,
  sanitizeSession,
  getGatewayStatus,
  runSessionAction,
  getGatewayQr,
};
