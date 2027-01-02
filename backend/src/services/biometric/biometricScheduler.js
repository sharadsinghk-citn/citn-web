/**
 * Optional automatic sync. Off unless BIOMETRIC_SYNC_ENABLED=true.
 *   BIOMETRIC_SYNC_INTERVAL  milliseconds between runs (min 30000, default 300000)
 * A tick is skipped while a manual or previous sync is still running, so runs never overlap.
 */
const { connectDB } = require("../../config/db");
const { runSync, isSyncRunning, getConfiguredDeviceId } = require("./biometricSyncService");

const MIN_INTERVAL_MS = 30000;
const DEFAULT_INTERVAL_MS = 300000;

function configuredInterval() {
  const n = Number(process.env.BIOMETRIC_SYNC_INTERVAL);
  return Number.isFinite(n) && n > 0 ? Math.max(MIN_INTERVAL_MS, n) : DEFAULT_INTERVAL_MS;
}

function isEnabled() {
  return String(process.env.BIOMETRIC_SYNC_ENABLED || "").toLowerCase() === "true";
}

/** Start the timer if enabled. Returns the timer, or null when disabled. */
function startBiometricScheduler({ log = console } = {}) {
  if (!isEnabled()) {
    log.log("Biometric auto-sync: off (set BIOMETRIC_SYNC_ENABLED=true to enable).");
    return null;
  }
  const intervalMs = configuredInterval();
  log.log(`Biometric auto-sync: on, every ${Math.round(intervalMs / 1000)}s.`);

  const tick = async () => {
    if (isSyncRunning()) return;
    try {
      const pool = await connectDB();
      const deviceId = await getConfiguredDeviceId(pool);
      const r = await runSync({ pool, deviceId });
      log.log(`Biometric auto-sync ${r.status}: fetched ${r.fetched}, new ${r.inserted}, unmapped ${r.unmapped}.`);
    } catch (err) {
      // Includes SYNC_BUSY races. Never let the timer crash the server.
      log.error(`Biometric auto-sync error: ${err.message}`);
    }
  };

  const timer = setInterval(tick, intervalMs);
  return timer;
}

module.exports = { startBiometricScheduler, configuredInterval, isEnabled };
