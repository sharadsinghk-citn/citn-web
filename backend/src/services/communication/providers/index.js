/**
 * Provider Adapter Interface & Concrete Implementations
 *
 * - OpenWA / wa-automate-nodejs Adapter (OPENWA_BASE_URL, OPENWA_SESSION_NAME, OPENWA_API_KEY)
 * - TextBee Android SMS Gateway Adapter (TEXTBEE_API_URL, TEXTBEE_DEVICE_ID, TEXTBEE_API_KEY)
 * - Pluggable Mock Registry for safe automated testing (NEVER sends real messages in tests)
 *
 * Crucial safety rules (Part 4.8, Part 8.2, Part 16, Part 20):
 * - A normal HTTP timeout AFTER a send request has been transmitted is classified
 *   as `AMBIGUOUS` (not `FAILED`), preventing blind duplicate re-sends!
 * - `ACCEPTED` means the gateway acknowledged queuing/sending; `DELIVERED` is only
 *   used when explicit delivery confirmation is returned by the provider.
 */

const { PROVIDERS, CHANNELS, CONNECTION_STATES } = require("../constants");

let mockOverrides = {
  OPENWA: null,
  TEXTBEE: null,
};

function setMockProvider(providerName, handler) {
  mockOverrides[providerName] = handler;
}

function clearMockProviders() {
  mockOverrides = { OPENWA: null, TEXTBEE: null };
}

/**
 * Helper: fetch with AbortController timeout that distinguishes connection
 * refusal (safe to retry) from post-write read timeout (ambiguous!).
 */
async function fetchWithTimeout(url, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const start = Date.now();
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const latencyMs = Date.now() - start;
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, text, json, latencyMs };
  } catch (err) {
    const latencyMs = Date.now() - start;
    const isAbort =
      err?.name === "AbortError" ||
      String(err?.message || "").toLowerCase().includes("abort");
    const code = err?.cause?.code || err?.code || (isAbort ? "ETIMEDOUT" : "NETWORK_ERROR");
    const wrapped = new Error(err?.message || "Network request failed");
    wrapped.code = code;
    wrapped.isTimeout = isAbort || code === "ETIMEDOUT" || code === "UND_ERR_HEADERS_TIMEOUT";
    wrapped.isConnectRefused =
      code === "ECONNREFUSED" ||
      code === "ENOTFOUND" ||
      code === "EHOSTUNREACH" ||
      code === "ECONNRESET";
    wrapped.latencyMs = latencyMs;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }
}

/* ============================================================================
 * 1. OpenWA / wa-automate-nodejs Provider Adapter
 * ============================================================================ */
class OpenWaProvider {
  constructor(env = process.env) {
    this.provider = PROVIDERS.OPENWA;
    this.channel = CHANNELS.WHATSAPP;
    this.enabled = String(env.OPENWA_ENABLED ?? "true").trim().toLowerCase() !== "false";
    this.baseUrl = (env.OPENWA_BASE_URL || "").replace(/\/+$/, "").replace(/\/api$/, "");
    this.sessionName = env.OPENWA_SESSION_NAME || "citn-web";
    this.sessionId = env.OPENWA_SESSION_ID || "";
    this.apiKey = env.OPENWA_API_KEY || "";
    this.timeoutMs = Number(env.OPENWA_TIMEOUT_MS) || 20000;
  }

  getHeaders() {
    const headers = { "Content-Type": "application/json" };
    if (this.apiKey) {
      headers["X-API-Key"] = this.apiKey;
      headers["api_key"] = this.apiKey;
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    }
    return headers;
  }

  isConfigured() {
    if (mockOverrides.OPENWA) return true;
    return this.enabled && Boolean(this.baseUrl);
  }

  /**
   * Harmless preflight health check (never sends messages to recipients).
   * Supports BOTH OpenWA v5 (`GET /health` + `/api/...`) AND OpenWA v4 (`POST /getConnectionState`).
   */
  async checkHealth() {
    if (mockOverrides.OPENWA?.checkHealth) {
      return mockOverrides.OPENWA.checkHealth();
    }

    if (!this.isConfigured()) {
      return {
        status: CONNECTION_STATES.DISCONNECTED,
        latencyMs: 0,
        errorCode: "NOT_CONFIGURED",
        errorMessage: this.enabled
          ? "OPENWA_BASE_URL is not configured in environment variables"
          : "OpenWA is disabled (OPENWA_ENABLED=false)",
        metadata: { sessionName: this.sessionName, configured: false },
      };
    }

    try {
      // 1. Try OpenWA v5 native GET /health endpoint first
      const v5HealthUrl = this.baseUrl.endsWith("/api")
        ? `${this.baseUrl.slice(0, -4)}/health`
        : `${this.baseUrl}/health`;

      const v5Res = await fetchWithTimeout(
        v5HealthUrl,
        {
          method: "GET",
          headers: this.getHeaders(),
        },
        8000
      );

      if (v5Res.ok && v5Res.json && typeof v5Res.json === "object" && ("connected" in v5Res.json || "session" in v5Res.json)) {
        const isConnected = Boolean(v5Res.json.connected || v5Res.json.session?.ready);
        const sessionState = String(
          v5Res.json.session?.state || v5Res.json.session?.status || (isConnected ? "CONNECTED" : "AUTHENTICATING")
        ).toUpperCase();

        // Also verify API key validity if OpenWA v5 reports apiKeyConfigured === true
        if (v5Res.json.capabilities?.apiKeyConfigured) {
          const authProbeUrl = this.baseUrl.endsWith("/api")
            ? this.baseUrl
            : `${this.baseUrl}/api`;
          const authProbe = await fetchWithTimeout(
            authProbeUrl,
            { method: "GET", headers: this.getHeaders() },
            5000
          );
          if (authProbe.status === 401 || authProbe.status === 403) {
            return {
              status: CONNECTION_STATES.AUTHENTICATION_ERROR,
              latencyMs: v5Res.latencyMs + authProbe.latencyMs,
              errorCode: `HTTP_${authProbe.status}`,
              errorMessage: "OpenWA rejected OPENWA_API_KEY (X-API-Key mismatch)",
              metadata: { sessionName: this.sessionName, version: v5Res.json.version },
            };
          }
        }

        if (isConnected) {
          return {
            status: CONNECTION_STATES.CONNECTED,
            latencyMs: v5Res.latencyMs,
            errorCode: null,
            errorMessage: null,
            metadata: {
              sessionName: this.sessionName,
              sessionState: "CONNECTED",
              version: v5Res.json.version || "5.x",
            },
          };
        }

        if (v5Res.json.qr || sessionState.includes("QR") || sessionState.includes("AUTH") || sessionState.includes("UNPAIRED")) {
          return {
            status: CONNECTION_STATES.AUTHENTICATION_ERROR,
            latencyMs: v5Res.latencyMs,
            errorCode: "QR_SCAN_REQUIRED",
            errorMessage:
              `OpenWA server is running, waiting for WhatsApp QR code scan (scan it in the CITN admin portal or at ${this.baseUrl}/dashboard/)`,
            metadata: { sessionName: this.sessionName, sessionState },
          };
        }

        return {
          status: CONNECTION_STATES.DEGRADED,
          latencyMs: v5Res.latencyMs,
          errorCode: `SESSION_${sessionState}`,
          errorMessage: `OpenWA session starting (${sessionState})`,
          metadata: { sessionName: this.sessionName, sessionState },
        };
      }

      // 2. Fallback to OpenWA v4 Easy API POST /getConnectionState
      const res = await fetchWithTimeout(
        `${this.baseUrl}/getConnectionState`,
        {
          method: "POST",
          headers: this.getHeaders(),
          body: JSON.stringify({ args: {} }),
        },
        8000
      );

      if (res.status === 401 || res.status === 403) {
        return {
          status: CONNECTION_STATES.AUTHENTICATION_ERROR,
          latencyMs: res.latencyMs,
          errorCode: `HTTP_${res.status}`,
          errorMessage: "OpenWA rejected API authentication credentials",
          metadata: { sessionName: this.sessionName },
        };
      }

      if (res.status === 429) {
        return {
          status: CONNECTION_STATES.RATE_LIMITED,
          latencyMs: res.latencyMs,
          errorCode: "HTTP_429",
          errorMessage: "OpenWA gateway reported rate limiting",
          metadata: { sessionName: this.sessionName },
        };
      }

      if (!res.ok) {
        return {
          status: CONNECTION_STATES.DISCONNECTED,
          latencyMs: res.latencyMs,
          errorCode: `HTTP_${res.status}`,
          errorMessage: `OpenWA health check returned HTTP ${res.status}`,
          metadata: { sessionName: this.sessionName },
        };
      }

      const rawState = String(
        res.json?.response ?? res.json?.state ?? res.json?.status ?? "CONNECTED"
      ).toUpperCase();

      if (rawState.includes("CONNECTED") || rawState === "OK" || rawState === "TRUE") {
        return {
          status: CONNECTION_STATES.CONNECTED,
          latencyMs: res.latencyMs,
          errorCode: null,
          errorMessage: null,
          metadata: { sessionName: this.sessionName, sessionState: rawState },
        };
      }

      if (rawState.includes("QR") || rawState.includes("UNPAIRED") || rawState.includes("LOGGED_OUT")) {
        return {
          status: CONNECTION_STATES.AUTHENTICATION_ERROR,
          latencyMs: res.latencyMs,
          errorCode: "SESSION_UNAUTHENTICATED",
          errorMessage: `OpenWA WhatsApp session is not authenticated (${rawState})`,
          metadata: { sessionName: this.sessionName, sessionState: rawState },
        };
      }

      return {
        status: CONNECTION_STATES.DEGRADED,
        latencyMs: res.latencyMs,
        errorCode: `SESSION_${rawState}`,
        errorMessage: `OpenWA reported state: ${rawState}`,
        metadata: { sessionName: this.sessionName, sessionState: rawState },
      };
    } catch (err) {
      return {
        status: CONNECTION_STATES.DISCONNECTED,
        latencyMs: err.latencyMs || 0,
        errorCode: err.code || "OPENWA_UNREACHABLE",
        errorMessage: err.message || "OpenWA server unreachable",
        metadata: { sessionName: this.sessionName },
      };
    }
  }

  /**
   * Sends a WhatsApp text message via OpenWA `/sendText`.
   * Formats +91XXXXXXXXXX -> 91XXXXXXXXXX@c.us as expected by wa-automate.
   */
  async sendMessage({ phone, message, idempotencyKey }) {
    if (mockOverrides.OPENWA?.sendMessage) {
      return mockOverrides.OPENWA.sendMessage({ phone, message, idempotencyKey });
    }

    if (!this.isConfigured()) {
      return {
        outcome: "FAILED",
        success: false,
        retryable: true,
        providerStateImpact: CONNECTION_STATES.DISCONNECTED,
        errorCode: "NOT_CONFIGURED",
        errorMessage: this.enabled ? "OPENWA_BASE_URL is not configured" : "OpenWA is disabled (OPENWA_ENABLED=false)",
        latencyMs: 0,
      };
    }

    const digits = String(phone).replace(/^\+/, "");
    const chatId = digits.includes("@c.us") ? digits : `${digits}@c.us`;

    const reqOptions = {
      method: "POST",
      headers: {
        ...this.getHeaders(),
        "X-Idempotency-Key": idempotencyKey || "",
      },
      body: JSON.stringify({
        to: chatId,
        content: message,
        args: {
          to: chatId,
          content: message,
        },
      }),
    };

    try {
      // OpenWA v5 mounts Easy API at /api/messages/sendText (and /api/sendText); OpenWA v4 uses /sendText
      const v5SendUrl = this.baseUrl.endsWith("/api")
        ? `${this.baseUrl}/messages/sendText`
        : `${this.baseUrl}/api/messages/sendText`;

      let res = await fetchWithTimeout(v5SendUrl, reqOptions, this.timeoutMs);
      if (res.status === 404 && !this.baseUrl.endsWith("/api")) {
        res = await fetchWithTimeout(`${this.baseUrl}/sendText`, reqOptions, this.timeoutMs);
      }

      const rawResponse = res.text?.slice(0, 4000) || "";

      if (res.status === 401 || res.status === 403) {
        return {
          outcome: "AUTH_ERROR",
          success: false,
          retryable: false,
          providerStateImpact: CONNECTION_STATES.AUTHENTICATION_ERROR,
          httpStatus: res.status,
          latencyMs: res.latencyMs,
          providerResponse: rawResponse,
          errorCode: `HTTP_${res.status}`,
          errorMessage: "OpenWA authentication failed",
        };
      }

      if (res.status === 429 || /rate.?limit|spam|restricted|banned/i.test(rawResponse)) {
        return {
          outcome: "RATE_LIMITED",
          success: false,
          retryable: false,
          pauseCampaign: true,
          providerStateImpact: CONNECTION_STATES.RATE_LIMITED,
          httpStatus: res.status,
          latencyMs: res.latencyMs,
          providerResponse: rawResponse,
          errorCode: "WA_RATE_LIMITED",
          errorMessage: "WhatsApp/OpenWA reported rate limit or account restriction",
        };
      }

      if (!res.ok || res.json?.success === false) {
        const msg = res.json?.error || res.json?.message || `OpenWA HTTP ${res.status}`;
        const isInvalidNumber = /not a valid|no lid|invalid wid|not registered/i.test(String(msg));
        // The WhatsApp session is stopped / not linked yet: nothing was sent, and it can succeed later.
        // Treat it as a gateway outage (job waits or falls back) instead of a permanent per-number failure.
        const sessionInactive = /not active|not started|not connected|not ready|not authenticated|start the session/i.test(
          String(res.json?.message || msg)
        );
        if (sessionInactive && !isInvalidNumber) {
          return {
            outcome: "FAILED",
            success: false,
            retryable: true,
            httpStatus: res.status,
            latencyMs: res.latencyMs,
            providerStateImpact: CONNECTION_STATES.DISCONNECTED,
            providerResponse: rawResponse,
            errorCode: "OPENWA_SESSION_INACTIVE",
            errorMessage: String(msg).slice(0, 450),
          };
        }
        return {
          outcome: "FAILED",
          success: false,
          retryable: !isInvalidNumber && res.status >= 500,
          httpStatus: res.status,
          latencyMs: res.latencyMs,
          providerResponse: rawResponse,
          errorCode: isInvalidNumber ? "INVALID_WHATSAPP_NUMBER" : `OPENWA_${res.status}`,
          errorMessage: String(msg).slice(0, 450),
        };
      }

      const msgId =
        typeof res.json?.data === "string"
          ? res.json.data
          : res.json?.data?.id ||
            (typeof res.json?.response === "string"
              ? res.json.response
              : res.json?.response?.id || res.json?.id || null);

      return {
        outcome: "ACCEPTED",
        success: true,
        httpStatus: res.status,
        latencyMs: res.latencyMs,
        providerMessageId: msgId ? String(msgId) : null,
        providerResponse: rawResponse,
      };
    } catch (err) {
      // CRITICAL (Part 4.8 & Part 16): If request timed out (not connection refused),
      // OpenWA may have already dispatched the WhatsApp message! Mark AMBIGUOUS.
      if (err.isTimeout && !err.isConnectRefused) {
        return {
          outcome: "AMBIGUOUS",
          success: false,
          retryable: false,
          latencyMs: err.latencyMs || this.timeoutMs,
          errorCode: "TIMEOUT_AMBIGUOUS",
          errorMessage:
            "OpenWA response timed out after transmit; marked AMBIGUOUS to prevent duplicate message",
        };
      }

      return {
        outcome: "FAILED",
        success: false,
        retryable: true,
        providerStateImpact: CONNECTION_STATES.DISCONNECTED,
        latencyMs: err.latencyMs || 0,
        errorCode: err.code || "OPENWA_NETWORK_ERROR",
        errorMessage: err.message || "OpenWA network failure",
      };
    }
  }
}

/* ============================================================================
 * 2. TextBee Android SMS Gateway Provider Adapter
 * ============================================================================ */
class TextBeeProvider {
  constructor(env = process.env) {
    this.provider = PROVIDERS.TEXTBEE;
    this.channel = CHANNELS.SMS;
    this.apiUrl = (env.TEXTBEE_API_URL || "https://api.textbee.dev/api/v1").replace(/\/+$/, "");
    this.deviceId = env.TEXTBEE_DEVICE_ID || "";
    this.apiKey = env.TEXTBEE_API_KEY || "";
    this.timeoutMs = Number(env.TEXTBEE_TIMEOUT_MS) || 15000;
  }

  getHeaders() {
    return {
      "Content-Type": "application/json",
      "x-api-key": this.apiKey,
    };
  }

  isConfigured() {
    if (mockOverrides.TEXTBEE) return true;
    return Boolean(this.apiUrl && this.deviceId && this.apiKey);
  }

  /**
   * Harmless preflight health check against TextBee device metadata endpoint.
   * Never sends an SMS.
   */
  async checkHealth() {
    if (mockOverrides.TEXTBEE?.checkHealth) {
      return mockOverrides.TEXTBEE.checkHealth();
    }

    if (!this.deviceId || !this.apiKey) {
      return {
        status: CONNECTION_STATES.DISCONNECTED,
        latencyMs: 0,
        errorCode: "NOT_CONFIGURED",
        errorMessage:
          "TEXTBEE_DEVICE_ID or TEXTBEE_API_KEY is not configured in environment variables",
        metadata: { configured: false },
      };
    }

    try {
      const res = await fetchWithTimeout(
        `${this.apiUrl}/gateway/devices/${encodeURIComponent(this.deviceId)}`,
        {
          method: "GET",
          headers: this.getHeaders(),
        },
        8000
      );

      if (res.status === 401 || res.status === 403) {
        return {
          status: CONNECTION_STATES.AUTHENTICATION_ERROR,
          latencyMs: res.latencyMs,
          errorCode: `HTTP_${res.status}`,
          errorMessage: "TextBee rejected x-api-key or device access",
          metadata: { deviceId: this.deviceId },
        };
      }

      if (res.status === 429) {
        return {
          status: CONNECTION_STATES.RATE_LIMITED,
          latencyMs: res.latencyMs,
          errorCode: "HTTP_429",
          errorMessage: "TextBee API rate limit reached",
          metadata: { deviceId: this.deviceId },
        };
      }

      if (!res.ok) {
        return {
          status: CONNECTION_STATES.DISCONNECTED,
          latencyMs: res.latencyMs,
          errorCode: `HTTP_${res.status}`,
          errorMessage: `TextBee health check returned HTTP ${res.status}`,
          metadata: { deviceId: this.deviceId },
        };
      }

      const deviceData = res.json?.data || res.json || {};
      const enabled = deviceData.enabled !== false;

      return {
        status: enabled ? CONNECTION_STATES.CONNECTED : CONNECTION_STATES.DEGRADED,
        latencyMs: res.latencyMs,
        errorCode: enabled ? null : "DEVICE_DISABLED",
        errorMessage: enabled ? null : "TextBee Android device is disabled or offline",
        metadata: {
          deviceId: this.deviceId,
          brand: deviceData.brand || null,
          model: deviceData.model || null,
          enabled,
        },
      };
    } catch (err) {
      return {
        status: CONNECTION_STATES.DISCONNECTED,
        latencyMs: err.latencyMs || 0,
        errorCode: err.code || "TEXTBEE_UNREACHABLE",
        errorMessage: err.message || "TextBee gateway unreachable",
        metadata: { deviceId: this.deviceId },
      };
    }
  }

  /**
   * Sends SMS via TextBee `/gateway/devices/{deviceId}/send-sms`.
   */
  async sendMessage({ phone, message, idempotencyKey }) {
    if (mockOverrides.TEXTBEE?.sendMessage) {
      return mockOverrides.TEXTBEE.sendMessage({ phone, message, idempotencyKey });
    }

    if (!this.deviceId || !this.apiKey) {
      return {
        outcome: "FAILED",
        success: false,
        retryable: true,
        providerStateImpact: CONNECTION_STATES.DISCONNECTED,
        errorCode: "NOT_CONFIGURED",
        errorMessage: "TEXTBEE_DEVICE_ID or TEXTBEE_API_KEY is missing",
        latencyMs: 0,
      };
    }

    try {
      const res = await fetchWithTimeout(
        `${this.apiUrl}/gateway/devices/${encodeURIComponent(this.deviceId)}/send-sms`,
        {
          method: "POST",
          headers: {
            ...this.getHeaders(),
            "X-Idempotency-Key": idempotencyKey || "",
          },
          body: JSON.stringify({
            recipients: [phone],
            message,
          }),
        },
        this.timeoutMs
      );

      const rawResponse = res.text?.slice(0, 4000) || "";

      if (res.status === 401 || res.status === 403) {
        return {
          outcome: "AUTH_ERROR",
          success: false,
          retryable: false,
          providerStateImpact: CONNECTION_STATES.AUTHENTICATION_ERROR,
          httpStatus: res.status,
          latencyMs: res.latencyMs,
          providerResponse: rawResponse,
          errorCode: `HTTP_${res.status}`,
          errorMessage: "TextBee API authentication failed",
        };
      }

      if (res.status === 429) {
        return {
          outcome: "RATE_LIMITED",
          success: false,
          retryable: false,
          pauseCampaign: true,
          providerStateImpact: CONNECTION_STATES.RATE_LIMITED,
          httpStatus: res.status,
          latencyMs: res.latencyMs,
          providerResponse: rawResponse,
          errorCode: "SMS_RATE_LIMITED",
          errorMessage: "TextBee SMS rate limit reached",
        };
      }

      if (!res.ok) {
        const msg = res.json?.message || res.json?.error || `TextBee HTTP ${res.status}`;
        return {
          outcome: "FAILED",
          success: false,
          retryable: res.status >= 500,
          httpStatus: res.status,
          latencyMs: res.latencyMs,
          providerResponse: rawResponse,
          errorCode: `TEXTBEE_${res.status}`,
          errorMessage: String(msg).slice(0, 450),
        };
      }

      const smsBatchId =
        res.json?.data?.smsBatchId ||
        res.json?.data?._id ||
        res.json?.smsBatchId ||
        res.json?.id ||
        null;

      return {
        outcome: "ACCEPTED",
        success: true,
        httpStatus: res.status,
        latencyMs: res.latencyMs,
        providerMessageId: smsBatchId ? String(smsBatchId) : null,
        providerResponse: rawResponse,
      };
    } catch (err) {
      if (err.isTimeout && !err.isConnectRefused) {
        return {
          outcome: "AMBIGUOUS",
          success: false,
          retryable: false,
          latencyMs: err.latencyMs || this.timeoutMs,
          errorCode: "TIMEOUT_AMBIGUOUS",
          errorMessage:
            "TextBee response timed out after transmit; marked AMBIGUOUS to prevent duplicate SMS",
        };
      }

      return {
        outcome: "FAILED",
        success: false,
        retryable: true,
        providerStateImpact: CONNECTION_STATES.DISCONNECTED,
        latencyMs: err.latencyMs || 0,
        errorCode: err.code || "TEXTBEE_NETWORK_ERROR",
        errorMessage: err.message || "TextBee network failure",
      };
    }
  }
}

function getProviderAdapter(channelOrProvider) {
  const key = String(channelOrProvider || "").toUpperCase();
  if (key === CHANNELS.WHATSAPP || key === PROVIDERS.OPENWA) {
    return new OpenWaProvider();
  }
  if (key === CHANNELS.SMS || key === PROVIDERS.TEXTBEE) {
    return new TextBeeProvider();
  }
  throw new Error(`Unsupported communication provider/channel: ${channelOrProvider}`);
}

module.exports = {
  OpenWaProvider,
  TextBeeProvider,
  getProviderAdapter,
  setMockProvider,
  clearMockProviders,
};
