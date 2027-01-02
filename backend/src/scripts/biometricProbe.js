/**
 * READ-ONLY probe for the biometric device. Run from backend/:
 *
 *   node src/scripts/biometricProbe.js
 *
 * Connects to BIOMETRIC_DEVICE_IP, prints device info and counts, and the
 * first few device user IDs. Does NOT write to the database and does NOT
 * clear any device log. Personal names are not printed.
 */

require("dotenv").config();
const svc = require("../services/biometricService");

(async () => {
  const started = Date.now();
  console.log(`Probing ${process.env.BIOMETRIC_DEVICE_IP}:${process.env.BIOMETRIC_DEVICE_PORT || 4370} ...`);

  try {
    const info = await svc.getDeviceInfo();
    console.log("Connected. userCount:", info.userCount, "| logCount:", info.logCount, "| logCapacity:", info.capacity);
    console.log("Raw info keys:", Object.keys(info.raw || {}).join(", "));

    const users = await svc.getDeviceUsers();
    console.log(`Users on device: ${users.length}. First IDs:`, users.slice(0, 10).map((u) => u.deviceUserId).join(", "));

    const logs = await svc.getAttendanceLogs();
    console.log(`Attendance punches on device: ${logs.length}`);
    if (logs.length) {
      const first = logs[0], last = logs[logs.length - 1];
      console.log("First punch:", first.recordTime.toISOString(), "user", first.deviceUserId);
      console.log("Last punch :", last.recordTime.toISOString(), "user", last.deviceUserId);
    }
    console.log(`Done in ${Date.now() - started} ms. No data was written.`);
    process.exit(0);
  } catch (err) {
    console.error(`FAILED [${err.code || "ERROR"}]: ${err.message}`);
    console.error("Checklist: device powered on, same LAN (192.168.29.x), port 4370 open, no other app connected to the device.");
    process.exit(1);
  }
})();
