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
const { createTCPHeader, decodeTCPHeader } = require("node-zklib/utils");
const { CMD_GET_TIME, CMD_SET_TIME, decodeDeviceTime, encodeDeviceTime } = require("./biometric/deviceTime");
const {
  buildUser72,
  CMD_USER_WRQ,
  CMD_REFRESHDATA,
  CMD_ACK_OK,
  CMD_ACK_ERROR,
} = require("./biometric/deviceUserPayload");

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
/**
 * Send one command and wait for ACK_OK / ACK_ERROR. node-zklib's requestData() only
 * resolves for payloads longer than 8 bytes, so a plain ACK would time out there.
 * Event packets and other replies on the same socket are skipped.
 */
function sendCommand(tcp, command, data, timeoutMs, minLength = 16) {
  return new Promise((resolve, reject) => {
    tcp.replyId++;
    const packet = createTCPHeader(command, tcp.sessionId, tcp.replyId, data);
    let acc = Buffer.alloc(0);
    let timer = null;
    const finish = (fn, value) => {
      clearTimeout(timer);
      tcp.socket.removeListener("data", onData);
      fn(value);
    };
    const onData = (chunk) => {
      acc = Buffer.concat([acc, chunk]);
      if (acc.length < 16) return;
      const header = decodeTCPHeader(acc.subarray(0, 16));
      if (header.commandId === CMD_ACK_OK || header.commandId === CMD_ACK_ERROR) {
        if (acc.length < minLength) return; // payload may arrive in a later chunk
        return finish(resolve, { header, payload: acc.subarray(16) });
      }
      acc = Buffer.alloc(0);
    };
    timer = setTimeout(
      () => finish(reject, new BiometricError(`device did not reply to command ${command}`, "TIMEOUT")),
      timeoutMs
    );
    tcp.socket.on("data", onData);
    tcp.socket.write(packet, (err) => {
      if (err) finish(reject, err);
    });
  });
}

/**
 * Create or update one device user (uid = userId = the student id).
 * Only called when BIOMETRIC_DEVICE_WRITE_ENABLED=true. Fingerprint is NOT written here:
 * the student still enrolls the finger on the device.
 */
async function setDeviceUser({ uid, userId, name }, overrides) {
  const payload = buildUser72({ uid, userId, name });
  return withDevice(async (zk) => {
    const tcp = zk.zklibTcp;
    const ack = await sendCommand(tcp, CMD_USER_WRQ, payload, 10000);
    if (ack.header.commandId !== CMD_ACK_OK) {
      throw new BiometricError(`device refused the user write (reply ${ack.header.commandId})`, "DEVICE");
    }
    // Ask the device to reload its user table. Best effort.
    await sendCommand(tcp, CMD_REFRESHDATA, Buffer.alloc(0), 5000).catch(() => {});
    return { ok: true, uid };
  }, overrides);
}

/** Device clock as wall-clock fields (device local time). */
async function getDeviceTime(overrides) {
  return withDevice(async (zk) => {
    const res = await sendCommand(zk.zklibTcp, CMD_GET_TIME, Buffer.alloc(0), 10000, 20);
    if (res.header.commandId !== CMD_ACK_OK || res.payload.length < 4) {
      throw new BiometricError("device did not return its clock", "DEVICE");
    }
    return decodeDeviceTime(res.payload.readUInt32LE(0));
  }, overrides);
}

/** Set the device clock. `fields` are wall-clock fields in the device's local time. */
async function setDeviceTime(fields, overrides) {
  const data = Buffer.alloc(4);
  data.writeUInt32LE(encodeDeviceTime(fields), 0);
  return withDevice(async (zk) => {
    const ack = await sendCommand(zk.zklibTcp, CMD_SET_TIME, data, 10000);
    if (ack.header.commandId !== CMD_ACK_OK) {
      throw new BiometricError(`device refused the clock set (reply ${ack.header.commandId})`, "DEVICE");
    }
    return { ok: true };
  }, overrides);
}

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
  setDeviceUser,
  getDeviceTime,
  setDeviceTime,
  BiometricError,
  readConfig,
  withDevice,
  getDeviceInfo,
  getDeviceUsers,
  getAttendanceLogs,
  checkConnection,
};
