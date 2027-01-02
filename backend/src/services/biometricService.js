/**
 * Biometric device communication (eSSL X2008 / ZKTeco-family TCP protocol).
 *
 * Phase 2 scope: READ-ONLY. This module connects to the device, reads device
 * info, users and attendance logs. It never writes to the database and never
 * clears logs on the device.
 *
 * Library: node-zklib (pinned). X2008 firmware can differ from the library's
 * test matrix, so every response shape is normalised here and must be
 * confirmed with scripts/biometricProbe.js on the real device first.
 *
 * Config (backend/.env, never hardcoded):
 *   BIOMETRIC_DEVICE_IP        e.g. 192.168.29.201
 *   BIOMETRIC_DEVICE_PORT      default 4370
 *   BIOMETRIC_DEVICE_TIMEOUT   ms, default 10000
 *   BIOMETRIC_DEVICE_RETRIES   extra attempts after the first, default 2
 */

const ZKLib = require("node-zklib");
const { installZklibGuard } = require("./biometric/zklibGuard");

installZklibGuard();

class BiometricError extends Error {
  constructor(message, code, cause) {
    super(message);
    this.name = "BiometricError";
    this.code = code; // CONFIG | CONNECT | TIMEOUT | DEVICE
    if (cause) this.cause = cause;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new BiometricError(`${label} timed out after ${ms} ms`, "TIMEOUT")),
      ms
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

function readConfig(overrides = {}) {
  const cfg = {
    ip: process.env.BIOMETRIC_DEVICE_IP,
    port: Number(process.env.BIOMETRIC_DEVICE_PORT || 4370),
    timeout: Number(process.env.BIOMETRIC_DEVICE_TIMEOUT || 10000),
    retries: Number(process.env.BIOMETRIC_DEVICE_RETRIES || 2),
    ...overrides,
  };
  if (!cfg.ip) {
    throw new BiometricError("BIOMETRIC_DEVICE_IP is not set", "CONFIG");
  }
  return cfg;
}

/**
 * Open a connection, run `fn(zk)`, always disconnect.
 * Retries the whole connect+operation with linear backoff.
 */
async function withDevice(fn, overrides = {}) {
  const cfg = readConfig(overrides);
  // Bulk reads (attendance logs) can legitimately take much longer than a handshake.
  const opTimeout = overrides.opTimeout || cfg.timeout * 6;

  let lastErr;
  for (let attempt = 1; attempt <= cfg.retries + 1; attempt++) {
    const zk = new ZKLib(cfg.ip, cfg.port, cfg.timeout, 4000);
    try {
      await withTimeout(zk.createSocket(), cfg.timeout, "connect");
      try {
        return await withTimeout(fn(zk), opTimeout, "device operation");
      } finally {
        await zk.disconnect().catch(() => {});
      }
    } catch (err) {
      lastErr = err;
      if (attempt <= cfg.retries) await sleep(1000 * attempt);
    }
  }

  if (lastErr instanceof BiometricError) throw lastErr;
  throw new BiometricError(
    `Device ${cfg.ip}:${cfg.port} unreachable after ${cfg.retries + 1} attempt(s): ${lastErr?.message || lastErr}`,
    "CONNECT",
    lastErr
  );
}

const unwrap = (res) => (Array.isArray(res) ? res : res?.data ?? []);

/** Device info: serial, firmware, platform, counts. Used as the connection check. */
async function getDeviceInfo(overrides) {
  return withDevice(async (zk) => {
    const info = await zk.getInfo();
    return {
      userCount: info?.userCounts ?? null,
      logCount: info?.logCounts ?? null,
      capacity: info?.logCapacity ?? null,
      raw: info,
    };
  }, overrides);
}

/** Registered users on the device. Normalised to { deviceUserId, name, role }. */
/**
 * Empty device: the bulk-read reply comes back empty, which node-zklib cannot parse.
 * If the device reports a count of 0, return [] without the bulk read. Any other value
 * (including unknown) still does the normal read.
 */
async function readIfNonEmpty(zk, countKey, readFn) {
  const info = await zk.getInfo().catch(() => null);
  if (info && info[countKey] === 0) return [];
  return unwrap(await readFn());
}

async function getDeviceUsers(overrides) {
  return withDevice(async (zk) => {
    const rows = await readIfNonEmpty(zk, "userCounts", () => zk.getUsers());
    return rows.map((u) => ({
      deviceUserId: String(u.userId ?? u.uid ?? ""),
      name: (u.name || "").trim(),
      role: u.role ?? null,
    })).filter((u) => u.deviceUserId !== "");
  }, overrides);
}

/**
 * Attendance punches currently stored on the device.
 * Normalised to { deviceUserId, recordTime (Date), punchState, verifyType }.
 * Read-only: does NOT clear the device log.
 */
async function getAttendanceLogs(overrides) {
  return withDevice(async (zk) => {
    const rows = await readIfNonEmpty(zk, "logCounts", () => zk.getAttendances());
    return rows
      .map((r) => ({
        deviceUserId: String(r.deviceUserId ?? r.userSn ?? ""),
        recordTime: r.recordTime instanceof Date ? r.recordTime : new Date(r.recordTime),
        punchState: r.state ?? r.punchState ?? null,
        verifyType: r.type ?? r.verifyType ?? null,
      }))
      .filter((r) => r.deviceUserId !== "" && !Number.isNaN(r.recordTime.getTime()));
  }, { ...overrides, opTimeout: overrides?.opTimeout || 120000 });
}

/** Quick health check for the admin UI. Never throws. */
async function checkConnection(overrides) {
  try {
    const info = await getDeviceInfo(overrides);
    return { ok: true, userCount: info.userCount, logCount: info.logCount };
  } catch (err) {
    return { ok: false, code: err.code || "CONNECT", message: err.message };
  }
}

module.exports = {
  readIfNonEmpty,
  BiometricError,
  readConfig,
  withDevice,
  getDeviceInfo,
  getDeviceUsers,
  getAttendanceLogs,
  checkConnection,
};
