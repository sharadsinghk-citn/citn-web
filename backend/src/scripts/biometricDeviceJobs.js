/**
 * Device queue control from the PC, no admin login or token needed. Run from backend/:
 *   node src/scripts/biometricDeviceJobs.js status
 *   node src/scripts/biometricDeviceJobs.js backfill             (dry run: counts only)
 *   node src/scripts/biometricDeviceJobs.js backfill --confirm   (queues existing active students)
 *   node src/scripts/biometricDeviceJobs.js run                  (processes one batch now)
 *
 * `run` writes to the device only when BIOMETRIC_DEVICE_WRITE_ENABLED=true. Otherwise it reports why it skipped.
 */
require("dotenv").config();
const { connectDB } = require("../config/db");
const { getConfiguredDeviceId } = require("../services/biometric/biometricSyncService");
const repo = require("../services/biometric/biometricRepo");
const { runDeviceJobsExclusive } = require("../services/biometric/deviceJobService");

const cmd = process.argv[2];
const confirm = process.argv.includes("--confirm");

(async () => {
  const pool = await connectDB();
  const deviceId = await getConfiguredDeviceId(pool);

  if (cmd === "status") {
    const r = await repo.listDeviceJobs(pool, deviceId, 10);
    console.log("Counts by status:", JSON.stringify(r.counts));
    console.log("Latest 10 jobs (ids and status only):");
    console.table(r.jobs.map((j) => ({ Id: j.Id, StudentId: j.StudentId, Status: j.Status, Attempts: j.Attempts, LastError: j.LastError })));
  } else if (cmd === "backfill") {
    const counts = await repo.backfillCounts(pool, deviceId);
    console.log("Backfill counts:", JSON.stringify(counts));
    if (!confirm) {
      console.log("DRY RUN. Nothing queued. Add --confirm to queue the students marked toQueue.");
    } else {
      const queued = await repo.backfillQueue(pool, deviceId);
      console.log(`Queued ${queued} students.`);
    }
  } else if (cmd === "run") {
    const r = await runDeviceJobsExclusive(pool, deviceId);
    console.log("Run result:", JSON.stringify(r));
  } else {
    console.log("Usage: node src/scripts/biometricDeviceJobs.js status | backfill [--confirm] | run");
    process.exit(2);
  }
  process.exit(0);
})().catch((err) => {
  console.error(`FAILED: ${err.message}`);
  process.exit(1);
});
