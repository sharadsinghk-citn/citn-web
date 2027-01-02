/**
 * One sync run: device -> raw punches -> daily attendance.
 *
 *   1. Read punches from the device (read-only).
 *   2. Remove duplicates inside the fetch.
 *   3. Store new raw punches (duplicates across runs are skipped by the database check).
 *   4. Recompute the affected DAYS from stored raw punches, so a day that arrives in
 *      two parts is still correct. Write one BIOMETRIC row per student per day.
 *   5. Record counts and status in BiometricSyncLogs.
 *
 * Runs are serialised in-process: a second call while one runs throws SYNC_BUSY.
 * The service is dependency-injected (repo, fetchLogs) so it is tested without
 * SQL Server or the device.
 */

const defaultRepo = require("./biometricRepo");
const calc = require("./attendanceCalc");
const { getAttendanceLogs } = require("../biometricService");

let running = false;

class SyncError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "SyncError";
    this.code = code;
  }
}

/**
 * @param {object} opts
 * @param {object} opts.pool          mssql pool (passed to the repo)
 * @param {number} opts.deviceId      DeviceId from BiometricDevices
 * @param {object} [opts.repo]        data access (defaults to biometricRepo)
 * @param {Function} [opts.fetchLogs] returns [{deviceUserId, recordTime, ...}] (defaults to device)
 * @param {string} [opts.lateAfter]   HH:mm for late minutes
 */
async function runSync({ pool, deviceId, repo = defaultRepo, fetchLogs = getAttendanceLogs, lateAfter } = {}) {
  if (!deviceId) throw new SyncError("deviceId is required", "BAD_REQUEST");
  if (running) throw new SyncError("A sync is already running. Try again in a minute.", "SYNC_BUSY");
  running = true;

  let logId = null;
  const summary = { fetched: 0, inserted: 0, skipped: 0, daysWritten: 0, unmapped: 0, status: "SUCCESS", error: null };

  try {
    logId = await repo.startSyncLog(pool, deviceId);

    // 1. Read from the device.
    const raw = await fetchLogs();
    summary.fetched = raw.length;

    // 2. Duplicates inside this fetch.
    const { unique, duplicates } = calc.dedupePunches(deviceId, raw);
    summary.skipped += duplicates;

    // 3. Store new punches. Already-stored ones are counted as skipped.
    const inserted = await repo.insertRawPunches(pool, deviceId, unique);
    summary.inserted = inserted;
    summary.skipped += unique.length - inserted;

    // 4. Recompute affected days from what is stored.
    if (unique.length > 0) {
      const days = uniqueDays(unique.map((p) => p.recordTime));
      const from = days[0];
      const to = new Date(days[days.length - 1].getFullYear(), days[days.length - 1].getMonth(), days[days.length - 1].getDate() + 1);
      const stored = await repo.loadRawPunches(pool, deviceId, from, to);
      const mapping = await repo.loadMappings(pool, deviceId);
      const { rows, skippedUnmapped } = calc.buildDailyAttendance(stored, mapping, { lateAfter });
      summary.unmapped = skippedUnmapped;
      for (const row of rows) {
        await repo.upsertBiometricDay(pool, row);
      }
      summary.daysWritten = rows.length;
    }

    await repo.markDeviceSynced(pool, deviceId);
    if (summary.unmapped > 0) summary.status = "PARTIAL";
  } catch (err) {
    summary.status = "FAILED";
    summary.error = String(err?.message || err).slice(0, 4000);
  } finally {
    running = false; // always released, even if the log row could not be written
    if (logId !== null) {
      await repo.finishSyncLog(pool, logId, {
        status: summary.status,
        fetched: summary.fetched,
        inserted: summary.inserted,
        skipped: summary.skipped,
        error: summary.error,
      });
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

module.exports = { runSync, isSyncRunning, SyncError, uniqueDays };
