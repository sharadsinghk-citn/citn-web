/**
 * New registration -> biometric device user.
 *
 * Off unless BIOMETRIC_PUSH_ENABLED=true. Registration only queues a row in
 * dbo.BiometricDeviceJobs, so a device that is offline never blocks registration.
 * The worker writes queued users to the device when it is reachable.
 *
 * Device writes happen only when BIOMETRIC_DEVICE_WRITE_ENABLED=true. With that off,
 * jobs stay PENDING and nothing is written to the device.
 *
 * A fingerprint cannot be created remotely: the student still scans the finger on the device once.
 * Summaries contain counts and ids only, never names.
 */

const db = require("./biometricRepo");
const bio = require("../biometricService");
const { getConfiguredDeviceId, runExclusive } = require("./biometricSyncService");
const { MAX_UID, deviceIdFromRegistration, deviceIdFullFromRegistration } = require("./deviceUserPayload");

const flag = (name) => String(process.env[name] || "").toLowerCase() === "true";
const pushEnabled = () => flag("BIOMETRIC_PUSH_ENABLED");
const writeEnabled = () => flag("BIOMETRIC_DEVICE_WRITE_ENABLED");

function maxAttempts() {
  const n = Number(process.env.BIOMETRIC_DEVICE_JOB_MAX_ATTEMPTS);
  return Number.isInteger(n) && n > 0 ? n : 5;
}

function pushInterval() {
  const n = Number(process.env.BIOMETRIC_PUSH_INTERVAL);
  return Number.isFinite(n) && n > 0 ? Math.max(15000, n) : 60000;
}

/** Queue a new student. Called after the registration transaction commits. */
async function enqueueDeviceUser({ pool, studentId, deviceId = null }) {
  if (!pushEnabled()) return { queued: false, reason: "PUSH_DISABLED" };
  const sid = Number(studentId);
  if (!Number.isInteger(sid) || sid < 1) return { queued: false, reason: "BAD_STUDENT_ID" };
  const dev = deviceId ?? (await getConfiguredDeviceId(pool));
  await db.insertDeviceJob(pool, { deviceId: dev, studentId: sid });
  return { queued: true, deviceId: dev };
}

const displayName = (row) => `${row.StudentFirstName || ""} ${row.StudentLastName || ""}`.trim();

/**
 * Process pending jobs once. `deps` lets tests inject a fake repo and device.
 * Stops the batch on the first device error, so the device is not hammered while it is down.
 */
async function processDeviceJobs({ pool, deviceId, deps = {} }) {
  const repo = deps.repo || db;
  const device = deps.bio || bio;
  const max = maxAttempts();
  const jobs = await repo.loadPendingDeviceJobs(pool, deviceId, max);
  const summary = { pending: jobs.length, written: 0, failed: 0, retrying: 0, skipped: null };
  if (!jobs.length) return summary;
  if (!writeEnabled()) return { ...summary, skipped: "WRITE_DISABLED" };

  const conn = await device.checkConnection();
  if (!conn.ok) return { ...summary, skipped: "DEVICE_OFFLINE", connectCode: conn.code };

  for (const job of jobs) {
    const uid = job.StudentId;
    if (uid > MAX_UID) {
      await repo.markDeviceJob(pool, job.Id, { status: "FAILED", attempts: job.Attempts, error: "ID_OUT_OF_RANGE" });
      summary.failed++;
      continue;
    }
    // Already on the device: never write a second device user for the same student.
    if (await repo.findStudentMapping(pool, { deviceId, studentId: uid })) {
      await repo.markDeviceJob(pool, job.Id, { status: "DONE", attempts: job.Attempts, error: "ALREADY_MAPPED" });
      summary.written++;
      continue;
    }

    // Device ID = last 4 digits. If they clash with another registration, use all digits.
    // Slot (uid) = StudentId. A clash on the fallback too is blocked, never overwritten.
    const last4 = deviceIdFromRegistration(job.RegistrationNumber);
    if (!last4) {
      await repo.markDeviceJob(pool, job.Id, { status: "FAILED", attempts: job.Attempts, error: "BAD_REGISTRATION_NUMBER" });
      summary.failed++;
      continue;
    }
    let deviceUserId = last4;
    if (await repo.findDeviceIdCollision(pool, { deviceId, studentId: uid, deviceUserId: last4 })) {
      const full = deviceIdFullFromRegistration(job.RegistrationNumber);
      if (!full || (await repo.findDeviceIdCollision(pool, { deviceId, studentId: uid, deviceUserId: full }))) {
        await repo.markDeviceJob(pool, job.Id, { status: "FAILED", attempts: job.Attempts, error: "DEVICE_ID_COLLISION" });
        summary.failed++;
        continue;
      }
      deviceUserId = full;
    }
    try {
      await device.setDeviceUser({ uid, userId: deviceUserId, name: displayName(job) });
    } catch (err) {
      const attempts = job.Attempts + 1;
      const status = attempts >= max ? "FAILED" : "PENDING";
      await repo.markDeviceJob(pool, job.Id, { status, attempts, error: String(err.message || err).slice(0, 500) });
      if (status === "FAILED") summary.failed++;
      else summary.retrying++;
      break;
    }
    await repo.ensureDeviceMapping(pool, {
      deviceId,
      studentId: uid,
      deviceUserId,
      registrationNumber: job.RegistrationNumber,
    });
    await repo.markDeviceJob(pool, job.Id, { status: "DONE", attempts: job.Attempts + 1, error: null });
    summary.written++;
  }
  return summary;
}

/** Same lock as sync, so two device sessions never overlap. Waits up to 30 s. */
function runDeviceJobsExclusive(pool, deviceId, deps) {
  return runExclusive(() => processDeviceJobs({ pool, deviceId, deps }), { waitMs: 30000 });
}

/** Timer for the worker. Returns null when push is disabled. */
function startDevicePushScheduler({ log = console } = {}) {
  if (!pushEnabled()) {
    log.log("Biometric device push: off (set BIOMETRIC_PUSH_ENABLED=true to enable).");
    return null;
  }
  const ms = pushInterval();
  log.log(`Biometric device push: on, every ${Math.round(ms / 1000)}s, device writes ${writeEnabled() ? "ON" : "OFF"}.`);

  const tick = async () => {
    try {
      const pool = await require("../../config/db").connectDB();
      const deviceId = await getConfiguredDeviceId(pool);
      const r = await runDeviceJobsExclusive(pool, deviceId);
      const happened = r.written || r.failed || r.retrying || (r.skipped && r.skipped !== "DEVICE_OFFLINE");
      if (happened) log.log(`Biometric device push: ${JSON.stringify(r)}`);
    } catch (err) {
      log.error(`Biometric device push error: ${err.message}`);
    }
  };
  return setInterval(tick, ms);
}

module.exports = {
  enqueueDeviceUser,
  processDeviceJobs,
  runDeviceJobsExclusive,
  startDevicePushScheduler,
  pushEnabled,
  writeEnabled,
};
