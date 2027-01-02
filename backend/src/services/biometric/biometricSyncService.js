/**
 * Sync and recompute for biometric attendance.
 *
 *   runSync:   device -> raw punches (deduplicated) -> attendance for a recent window.
 *   recomputeRange: rebuild BIOMETRIC attendance rows for a date range from stored
 *                   raw punches and the current mapping. Used after mapping changes.
 *
 * Attendance is always rebuilt from stored raw punches, never patched, so:
 *   - a day that arrives in two parts is correct,
 *   - a punch that becomes mapped later is counted on the next sync,
 *   - unmapping a user removes that student's biometric rows for those days.
 *
 * Only one sync or recompute runs at a time in this process (SYNC_BUSY).
 * The service is dependency-injected (repo, fetchLogs) so it is tested without
 * SQL Server or the device.
 */

const defaultRepo = require("./biometricRepo");
const calc = require("./attendanceCalc");
const { getAttendanceLogs, readConfig } = require("../biometricService");

let running = false;

class SyncError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "SyncError";
    this.code = code;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Run `fn` while holding the single process-wide lock. With waitMs > 0, wait up to
 * that long for a running sync to finish before giving up with SYNC_BUSY.
 */
async function runExclusive(fn, { waitMs = 0 } = {}) {
  const started = Date.now();
  while (running) {
    if (Date.now() - started >= waitMs) {
      throw new SyncError("A sync is already running. Try again in a minute.", "SYNC_BUSY");
    }
    await sleep(500);
  }
  running = true;
  try {
    return await fn();
  } finally {
    running = false;
  }
}

/** Days of recent attendance rebuilt on every sync (late mappings and corrections). */
function recomputeWindowDays() {
  const n = Number(process.env.BIOMETRIC_RECOMPUTE_DAYS);
  return Number.isInteger(n) && n > 0 ? n : 31;
}

/** Device row id for the configured IP and port (created on first use). */
async function getConfiguredDeviceId(pool) {
  const cfg = readConfig();
  return defaultRepo.ensureDevice(pool, {
    ip: cfg.ip,
    port: cfg.port,
    name: process.env.BIOMETRIC_DEVICE_NAME || "eSSL X2008",
    model: "eSSL X2008",
  });
}

/**
 * Rebuild BIOMETRIC rows for [from, to). Counts unmapped punches in the range.
 * Caller must hold the lock (use runExclusive).
 */
async function recomputeRange({ pool, deviceId, repo = defaultRepo, from, to, lateAfter }) {
  const stored = await repo.loadRawPunches(pool, deviceId, from, to);
  const mapping = await repo.loadMappings(pool, deviceId);
  const { rows, skippedUnmapped } = calc.buildDailyAttendance(stored, mapping, {
    lateAfter: lateAfter ?? process.env.BIOMETRIC_LATE_AFTER,
  });
  await repo.replaceBiometricRange(pool, from, to, rows);
  return { daysWritten: rows.length, unmapped: skippedUnmapped };
}

/** Rebuild every day that has stored punches. Used after a mapping change. */
async function recomputeAll({ pool, deviceId, repo = defaultRepo, lateAfter }) {
  const bounds = await repo.punchBounds(pool, deviceId);
  if (!bounds) return { daysWritten: 0, unmapped: 0 };
  const first = calc.startOfDay(new Date(bounds.first));
  const last = calc.startOfDay(new Date(bounds.last));
  const to = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  return recomputeRange({ pool, deviceId, repo, from: first, to, lateAfter });
}

/**
 * One sync run. Never throws for device or SQL failures: the result carries
 * status SUCCESS, PARTIAL or FAILED, and the sync log records the same.
 *
 * @param {object} opts
 * @param {object} opts.pool          mssql pool (passed to the repo)
 * @param {number} opts.deviceId      DeviceId from BiometricDevices
 * @param {object} [opts.repo]        data access (defaults to biometricRepo)
 * @param {Function} [opts.fetchLogs] returns [{deviceUserId, recordTime, ...}] (defaults to device)
 * @param {string} [opts.lateAfter]   HH:mm for late minutes (defaults to BIOMETRIC_LATE_AFTER)
 * @param {Date}   [opts.now]         reference time for the recompute window (tests)
 */
async function runSync({ pool, deviceId, repo = defaultRepo, fetchLogs = getAttendanceLogs, lateAfter, now = new Date() } = {}) {
  if (!deviceId) throw new SyncError("deviceId is required", "BAD_REQUEST");
  if (running) throw new SyncError("A sync is already running. Try again in a minute.", "SYNC_BUSY");
  running = true;

  let logId = null;
  const summary = { fetched: 0, inserted: 0, skipped: 0, daysWritten: 0, unmapped: 0, status: "SUCCESS", error: null };

  try {
    logId = await repo.startSyncLog(pool, deviceId);

    // 1. Read from the device (read-only).
    const raw = await fetchLogs();
    summary.fetched = raw.length;

    // 2. Duplicates inside this fetch.
    const { unique, duplicates } = calc.dedupePunches(deviceId, raw);
    summary.skipped += duplicates;

    // 3. Store new punches. Already-stored ones are counted as skipped.
    const inserted = await repo.insertRawPunches(pool, deviceId, unique);
    summary.inserted = inserted;
    summary.skipped += unique.length - inserted;

    // 4. Rebuild attendance from stored punches: the recent window, plus any
    //    older day that received new punches.
    //    The range also reaches the latest new punch, so a device clock ahead of
    //    this server's clock does not leave punches out of the rebuild.
    const today = calc.startOfDay(now);
    let from = new Date(today.getFullYear(), today.getMonth(), today.getDate() - recomputeWindowDays());
    let to = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    if (unique.length > 0) {
      const days = uniqueDays(unique.map((p) => p.recordTime));
      if (days[0] < from) from = days[0];
      const lastNew = days[days.length - 1];
      const lastNewEnd = new Date(lastNew.getFullYear(), lastNew.getMonth(), lastNew.getDate() + 1);
      if (lastNewEnd > to) to = lastNewEnd;
    }
    const result = await recomputeRange({ pool, deviceId, repo, from, to, lateAfter });
    summary.daysWritten = result.daysWritten;
    summary.unmapped = result.unmapped;

    await repo.markDeviceSynced(pool, deviceId);
    if (summary.unmapped > 0) summary.status = "PARTIAL";
  } catch (err) {
    summary.status = "FAILED";
    summary.error = String(err?.message || err).slice(0, 4000);
  } finally {
    running = false; // always released, even if the log row could not be written
    if (logId !== null) {
      try {
        await repo.finishSyncLog(pool, logId, {
          status: summary.status,
          fetched: summary.fetched,
          inserted: summary.inserted,
          skipped: summary.skipped,
          error: summary.error,
        });
      } catch (logErr) {
        // Do not hide the sync result or break the caller if only the audit-log update failed.
        console.error("[biometric] could not finish sync log", logId, logErr?.message || logErr);
      }
    }
  }

  return { syncLogId: logId, ...summary };
}

/** Distinct local calendar days (as local midnight Dates), sorted. */
function uniqueDays(dates) {
  const set = new Map();
  for (const d of dates) {
    const day = calc.startOfDay(d instanceof Date ? d : new Date(d));
    set.set(day.getTime(), day);
  }
  return [...set.values()].sort((a, b) => a - b);
}

function isSyncRunning() {
  return running;
}

module.exports = {
  runSync,
  recomputeRange,
  recomputeAll,
  runExclusive,
  getConfiguredDeviceId,
  recomputeWindowDays,
  isSyncRunning,
  SyncError,
  uniqueDays,
};
