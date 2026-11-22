/**
 * Centralized Connection Health Manager & Provider Circuit Breaker
 * (Part 4.1 - 4.8 & Part 20)
 *
 * Monitors independently:
 *   1. SQL_SERVER  (Microsoft SQL Server 2025 via authenticated query + schema verify)
 *   2. OPENWA      (OpenWA / wa-automate-nodejs WhatsApp Gateway)
 *   3. TEXTBEE     (TextBee Android SMS Gateway)
 *   4. WORKER      (Standalone Notification Worker heartbeat & lock health)
 *   5. INTERNAL_API (Express / BFF readiness)
 */

const os = require("os");
const { connectDB } = require("../../config/db");
const {
  COMPONENT_IDS,
  CONNECTION_STATES,
  CIRCUIT_STATES,
  DEFAULT_SYSTEM_SETTINGS,
  PROVIDERS,
} = require("./constants");
const { getProviderAdapter } = require("./providers");

// In-memory snapshot (survives SQL Server outages so UI/Worker can still read health!)
const inMemoryHealth = {
  [COMPONENT_IDS.SQL_SERVER]: {
    componentId: COMPONENT_IDS.SQL_SERVER,
    status: CONNECTION_STATES.UNKNOWN,
    circuitState: CIRCUIT_STATES.CLOSED,
    consecutiveFailures: 0,
    circuitOpenedAt: null,
    lastCheckAt: null,
    lastSuccessAt: null,
    lastFailureAt: null,
    responseTimeMs: null,
    errorCode: null,
    errorMessage: null,
    metadata: {},
  },
  [COMPONENT_IDS.OPENWA]: {
    componentId: COMPONENT_IDS.OPENWA,
    status: CONNECTION_STATES.UNKNOWN,
    circuitState: CIRCUIT_STATES.CLOSED,
    consecutiveFailures: 0,
    circuitOpenedAt: null,
    lastCheckAt: null,
    lastSuccessAt: null,
    lastFailureAt: null,
    responseTimeMs: null,
    errorCode: null,
    errorMessage: null,
    metadata: {},
  },
  [COMPONENT_IDS.TEXTBEE]: {
    componentId: COMPONENT_IDS.TEXTBEE,
    status: CONNECTION_STATES.UNKNOWN,
    circuitState: CIRCUIT_STATES.CLOSED,
    consecutiveFailures: 0,
    circuitOpenedAt: null,
    lastCheckAt: null,
    lastSuccessAt: null,
    lastFailureAt: null,
    responseTimeMs: null,
    errorCode: null,
    errorMessage: null,
    metadata: {},
  },
  [COMPONENT_IDS.WORKER]: {
    componentId: COMPONENT_IDS.WORKER,
    status: CONNECTION_STATES.UNKNOWN,
    circuitState: CIRCUIT_STATES.CLOSED,
    consecutiveFailures: 0,
    circuitOpenedAt: null,
    lastCheckAt: null,
    lastSuccessAt: null,
    lastFailureAt: null,
    responseTimeMs: null,
    errorCode: null,
    errorMessage: null,
    workerPid: null,
    workerHostname: null,
    metadata: {},
  },
  [COMPONENT_IDS.INTERNAL_API]: {
    componentId: COMPONENT_IDS.INTERNAL_API,
    status: CONNECTION_STATES.CONNECTED,
    circuitState: CIRCUIT_STATES.CLOSED,
    consecutiveFailures: 0,
    circuitOpenedAt: null,
    lastCheckAt: new Date().toISOString(),
    lastSuccessAt: new Date().toISOString(),
    lastFailureAt: null,
    responseTimeMs: 1,
    errorCode: null,
    errorMessage: null,
    metadata: { pid: process.pid, hostname: os.hostname() },
  },
};

// Optional test hook to simulate SQL Server disconnect/reconnect deterministically
let simulatedSqlOutageError = null;
function setSimulatedSqlOutage(errorOrNull) {
  simulatedSqlOutageError = errorOrNull;
}

/**
 * Evaluates circuit breaker permission for a provider (`OPENWA` or `TEXTBEE`).
 */
function canDispatchToComponent(componentId, cbSettings = DEFAULT_SYSTEM_SETTINGS.circuitBreaker) {
  const entry = inMemoryHealth[componentId];
  if (!entry) return { allowed: true, circuitState: CIRCUIT_STATES.CLOSED };

  const resetMs = (Number(cbSettings?.resetTimeoutSec) || 60) * 1000;

  if (entry.circuitState === CIRCUIT_STATES.OPEN) {
    const openedTs = entry.circuitOpenedAt ? new Date(entry.circuitOpenedAt).getTime() : 0;
    if (Date.now() - openedTs >= resetMs) {
      // Transition OPEN -> HALF_OPEN for a single probe
      entry.circuitState = CIRCUIT_STATES.HALF_OPEN;
      return { allowed: true, circuitState: CIRCUIT_STATES.HALF_OPEN };
    }
    return {
      allowed: false,
      circuitState: CIRCUIT_STATES.OPEN,
      reason: entry.errorMessage || `${componentId} circuit breaker is OPEN`,
    };
  }

  return { allowed: true, circuitState: entry.circuitState };
}

/**
 * Updates circuit-breaker & health state after a health check or dispatch attempt.
 */
async function recordComponentOutcome(
  componentId,
  {
    status,
    success,
    latencyMs = null,
    errorCode = null,
    errorMessage = null,
    metadata = null,
    workerPid = null,
    workerHostname = null,
  },
  cbSettings = DEFAULT_SYSTEM_SETTINGS.circuitBreaker
) {
  const nowIso = new Date().toISOString();
  const prev = inMemoryHealth[componentId] || {
    componentId,
    consecutiveFailures: 0,
    circuitState: CIRCUIT_STATES.CLOSED,
  };

  const threshold = Number(cbSettings?.failureThreshold) || 3;
  let consecutiveFailures = success ? 0 : (prev.consecutiveFailures || 0) + 1;
  let circuitState = prev.circuitState || CIRCUIT_STATES.CLOSED;
  let circuitOpenedAt = prev.circuitOpenedAt || null;

  if (success) {
    circuitState = CIRCUIT_STATES.CLOSED;
    circuitOpenedAt = null;
  } else if (
    status === CONNECTION_STATES.AUTHENTICATION_ERROR ||
    status === CONNECTION_STATES.RATE_LIMITED ||
    consecutiveFailures >= threshold ||
    prev.circuitState === CIRCUIT_STATES.HALF_OPEN
  ) {
    circuitState = CIRCUIT_STATES.OPEN;
    circuitOpenedAt = nowIso;
  }

  const updated = {
    ...prev,
    componentId,
    status,
    circuitState,
    consecutiveFailures,
    circuitOpenedAt,
    lastCheckAt: nowIso,
    lastSuccessAt: success ? nowIso : prev.lastSuccessAt || null,
    lastFailureAt: success ? prev.lastFailureAt || null : nowIso,
    responseTimeMs: latencyMs,
    errorCode: success ? null : errorCode,
    errorMessage: success ? null : errorMessage,
    workerPid: workerPid ?? prev.workerPid ?? null,
    workerHostname: workerHostname ?? prev.workerHostname ?? null,
    metadata: metadata || prev.metadata || {},
  };

  inMemoryHealth[componentId] = updated;

  // Persist to SQL Server if SQL Server itself is reachable
  if (componentId !== COMPONENT_IDS.SQL_SERVER || success) {
    try {
      if (simulatedSqlOutageError) throw simulatedSqlOutageError;
      const pool = await connectDB();
      await pool
        .request()
        .input("compId", componentId)
        .input("status", updated.status)
        .input("circuit", updated.circuitState)
        .input("failures", updated.consecutiveFailures)
        .input("openedAt", updated.circuitOpenedAt ? new Date(updated.circuitOpenedAt) : null)
        .input("checkAt", new Date(nowIso))
        .input("successAt", updated.lastSuccessAt ? new Date(updated.lastSuccessAt) : null)
        .input("failureAt", updated.lastFailureAt ? new Date(updated.lastFailureAt) : null)
        .input("latency", updated.responseTimeMs)
        .input("errCode", updated.errorCode)
        .input("errMsg", updated.errorMessage ? String(updated.errorMessage).slice(0, 490) : null)
        .input("pid", updated.workerPid)
        .input("host", updated.workerHostname)
        .input("meta", JSON.stringify(updated.metadata || {}))
        .query(`
          MERGE dbo.CommGatewayHealth AS target
          USING (SELECT @compId AS ComponentId) AS src
          ON target.ComponentId = src.ComponentId
          WHEN MATCHED THEN
            UPDATE SET
              Status = @status,
              CircuitState = @circuit,
              ConsecutiveFailures = @failures,
              CircuitOpenedAt = @openedAt,
              LastCheckAt = @checkAt,
              LastSuccessAt = @successAt,
              LastFailureAt = @failureAt,
              ResponseTimeMs = @latency,
              ErrorCode = @errCode,
              ErrorMessage = @errMsg,
              WorkerPid = COALESCE(@pid, target.WorkerPid),
              WorkerHostname = COALESCE(@host, target.WorkerHostname),
              MetadataJson = @meta,
              UpdatedAt = SYSUTCDATETIME()
          WHEN NOT MATCHED THEN
            INSERT (
              ComponentId, Status, CircuitState, ConsecutiveFailures, CircuitOpenedAt,
              LastCheckAt, LastSuccessAt, LastFailureAt, ResponseTimeMs,
              ErrorCode, ErrorMessage, WorkerPid, WorkerHostname, MetadataJson
            )
            VALUES (
              @compId, @status, @circuit, @failures, @openedAt,
              @checkAt, @successAt, @failureAt, @latency,
              @errCode, @errMsg, @pid, @host, @meta
            );
        `);
    } catch {
      // Never crash health recording when SQL Server is unreachable
    }
  }

  return updated;
}

/**
 * 1. Authenticated SQL Server connectivity + communication schema check (Part 4.3).
 * Never assumes DB is healthy merely because port 1433 is open.
 */
async function checkSqlServerHealth(cbSettings) {
  const start = Date.now();
  try {
    if (simulatedSqlOutageError) {
      throw simulatedSqlOutageError;
    }

    const pool = await connectDB();
    const res = await pool.request().query(`
      SELECT
        1 AS alive,
        CASE WHEN OBJECT_ID('dbo.NotificationQueue', 'U') IS NOT NULL THEN 1 ELSE 0 END AS hasQueueTable,
        CASE WHEN OBJECT_ID('dbo.Campaigns', 'U') IS NOT NULL THEN 1 ELSE 0 END AS hasCampaignsTable
    `);
    const latencyMs = Date.now() - start;
    const row = res.recordset?.[0] || {};
    const schemaReady = row.hasQueueTable === 1 && row.hasCampaignsTable === 1;

    return await recordComponentOutcome(
      COMPONENT_IDS.SQL_SERVER,
      {
        status: schemaReady ? CONNECTION_STATES.CONNECTED : CONNECTION_STATES.DEGRADED,
        success: schemaReady,
        latencyMs,
        errorCode: schemaReady ? null : "SCHEMA_INCOMPLETE",
        errorMessage: schemaReady
          ? null
          : "Communication tables missing; run ensureCommunicationSchema migration",
        metadata: { schemaReady },
      },
      cbSettings
    );
  } catch (err) {
    const latencyMs = Date.now() - start;
    const isAuthErr = /login failed|authentication|password/i.test(String(err?.message || ""));
    return await recordComponentOutcome(
      COMPONENT_IDS.SQL_SERVER,
      {
        status: isAuthErr
          ? CONNECTION_STATES.AUTHENTICATION_ERROR
          : CONNECTION_STATES.DISCONNECTED,
        success: false,
        latencyMs,
        errorCode: err?.code || "SQL_DISCONNECTED",
        errorMessage: err?.message || "Microsoft SQL Server unavailable",
      },
      cbSettings
    );
  }
}

/**
 * 2. OpenWA WhatsApp Gateway health check.
 */
async function checkOpenWaHealth(cbSettings) {
  const adapter = getProviderAdapter(PROVIDERS.OPENWA);
  const probe = await adapter.checkHealth();
  return await recordComponentOutcome(
    COMPONENT_IDS.OPENWA,
    {
      status: probe.status,
      success: probe.status === CONNECTION_STATES.CONNECTED,
      latencyMs: probe.latencyMs,
      errorCode: probe.errorCode,
      errorMessage: probe.errorMessage,
      metadata: probe.metadata,
    },
    cbSettings
  );
}

/**
 * 3. TextBee SMS Gateway health check.
 */
async function checkTextBeeHealth(cbSettings) {
  const adapter = getProviderAdapter(PROVIDERS.TEXTBEE);
  const probe = await adapter.checkHealth();
  return await recordComponentOutcome(
    COMPONENT_IDS.TEXTBEE,
    {
      status: probe.status,
      success: probe.status === CONNECTION_STATES.CONNECTED,
      latencyMs: probe.latencyMs,
      errorCode: probe.errorCode,
      errorMessage: probe.errorMessage,
      metadata: probe.metadata,
    },
    cbSettings
  );
}

/**
 * 4. Worker heartbeat check (reads persisted heartbeat from CommGatewayHealth).
 */
async function checkWorkerHealth(workerSettings = DEFAULT_SYSTEM_SETTINGS.worker) {
  const staleSec = Number(workerSettings?.workerStaleThresholdSec) || 45;
  try {
    if (simulatedSqlOutageError) throw simulatedSqlOutageError;
    const pool = await connectDB();
    const res = await pool
      .request()
      .input("compId", COMPONENT_IDS.WORKER)
      .query("SELECT * FROM dbo.CommGatewayHealth WHERE ComponentId = @compId");

    const row = res.recordset?.[0];
    if (!row || !row.LastSuccessAt) {
      const state = {
        ...inMemoryHealth[COMPONENT_IDS.WORKER],
        status: CONNECTION_STATES.DISCONNECTED,
        lastCheckAt: new Date().toISOString(),
        errorCode: "WORKER_NOT_STARTED",
        errorMessage: "Notification worker has not reported a heartbeat yet",
      };
      inMemoryHealth[COMPONENT_IDS.WORKER] = state;
      return state;
    }

    const ageSec = (Date.now() - new Date(row.LastSuccessAt).getTime()) / 1000;
    const isAlive = row.Status === CONNECTION_STATES.CONNECTED && ageSec <= staleSec;

    const state = {
      componentId: COMPONENT_IDS.WORKER,
      status: isAlive ? CONNECTION_STATES.CONNECTED : CONNECTION_STATES.DISCONNECTED,
      circuitState: CIRCUIT_STATES.CLOSED,
      consecutiveFailures: isAlive ? 0 : 1,
      circuitOpenedAt: null,
      lastCheckAt: new Date().toISOString(),
      lastSuccessAt: new Date(row.LastSuccessAt).toISOString(),
      lastFailureAt: row.LastFailureAt ? new Date(row.LastFailureAt).toISOString() : null,
      responseTimeMs: Math.round(ageSec * 1000),
      errorCode: isAlive ? null : "WORKER_HEARTBEAT_STALE",
      errorMessage: isAlive
        ? null
        : `Worker heartbeat is stale (${Math.round(ageSec)}s old; threshold ${staleSec}s)`,
      workerPid: row.WorkerPid || null,
      workerHostname: row.WorkerHostname || null,
      metadata: row.MetadataJson ? JSON.parse(row.MetadataJson) : {},
    };
    inMemoryHealth[COMPONENT_IDS.WORKER] = state;
    return state;
  } catch (err) {
    return {
      ...inMemoryHealth[COMPONENT_IDS.WORKER],
      status: CONNECTION_STATES.UNKNOWN,
      lastCheckAt: new Date().toISOString(),
      errorCode: "WORKER_CHECK_FAILED",
      errorMessage: err?.message || "Unable to verify worker heartbeat while DB is offline",
    };
  }
}

/**
 * Called periodically by the standalone Notification Worker to record liveness.
 */
async function recordWorkerHeartbeat(extraMeta = {}) {
  return recordComponentOutcome(COMPONENT_IDS.WORKER, {
    status: CONNECTION_STATES.CONNECTED,
    success: true,
    latencyMs: 1,
    workerPid: process.pid,
    workerHostname: os.hostname(),
    metadata: {
      uptimeSec: Math.round(process.uptime()),
      ...extraMeta,
    },
  });
}

/**
 * Runs full health check across all 5 monitored components.
 */
async function checkAllConnections(settings = DEFAULT_SYSTEM_SETTINGS) {
  const sqlHealth = await checkSqlServerHealth(settings.circuitBreaker);

  const [openwaHealth, textbeeHealth, workerHealth] = await Promise.all([
    checkOpenWaHealth(settings.circuitBreaker),
    checkTextBeeHealth(settings.circuitBreaker),
    sqlHealth.status === CONNECTION_STATES.CONNECTED
      ? checkWorkerHealth(settings.worker)
      : Promise.resolve({
          ...inMemoryHealth[COMPONENT_IDS.WORKER],
          status: CONNECTION_STATES.UNKNOWN,
          errorMessage: "Cannot verify worker while SQL Server is disconnected",
        }),
  ]);

  const internalApi = await recordComponentOutcome(COMPONENT_IDS.INTERNAL_API, {
    status:
      sqlHealth.status === CONNECTION_STATES.CONNECTED
        ? CONNECTION_STATES.CONNECTED
        : CONNECTION_STATES.DEGRADED,
    success: sqlHealth.status === CONNECTION_STATES.CONNECTED,
    latencyMs: 1,
    errorCode: sqlHealth.status === CONNECTION_STATES.CONNECTED ? null : "DB_DEPENDENCY_DOWN",
    errorMessage:
      sqlHealth.status === CONNECTION_STATES.CONNECTED
        ? null
        : "API reachable, but SQL Server database dependency is offline",
    metadata: { pid: process.pid, hostname: os.hostname() },
  });

  const bothGatewaysDown =
    openwaHealth.status !== CONNECTION_STATES.CONNECTED &&
    textbeeHealth.status !== CONNECTION_STATES.CONNECTED;

  return {
    checkedAt: new Date().toISOString(),
    overallHealthy:
      sqlHealth.status === CONNECTION_STATES.CONNECTED &&
      workerHealth.status === CONNECTION_STATES.CONNECTED &&
      !bothGatewaysDown,
    bothGatewaysUnavailable: bothGatewaysDown,
    components: {
      [COMPONENT_IDS.SQL_SERVER]: sqlHealth,
      [COMPONENT_IDS.OPENWA]: openwaHealth,
      [COMPONENT_IDS.TEXTBEE]: textbeeHealth,
      [COMPONENT_IDS.WORKER]: workerHealth,
      [COMPONENT_IDS.INTERNAL_API]: internalApi,
    },
  };
}

function getCachedHealthSnapshot() {
  return {
    checkedAt: new Date().toISOString(),
    components: { ...inMemoryHealth },
  };
}

module.exports = {
  checkSqlServerHealth,
  checkOpenWaHealth,
  checkTextBeeHealth,
  checkWorkerHealth,
  recordWorkerHeartbeat,
  recordComponentOutcome,
  canDispatchToComponent,
  checkAllConnections,
  getCachedHealthSnapshot,
  setSimulatedSqlOutage,
};
