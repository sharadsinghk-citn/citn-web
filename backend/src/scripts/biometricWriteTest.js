/**
 * MANUAL write test for one device user. Run from backend/:
 *   node src/scripts/biometricWriteTest.js <uid 1-65535> <deviceId 1-9 digits>            (dry run)
 *   node src/scripts/biometricWriteTest.js <uid 1-65535> <deviceId 1-9 digits> --confirm  (writes to device)
 *
 * Use a test uid that no student uses (for example 9999). Afterwards, delete this user
 * on the device screen (User Mgt > Delete). The script never deletes users itself.
 */
require("dotenv").config();
const bio = require("../services/biometricService");

(async () => {
  const uid = Number(process.argv[2]);
  const deviceUserId = String(process.argv[3] ?? "");
  if (!Number.isInteger(uid) || uid < 1 || uid > 65535 || !/^\d{1,9}$/.test(deviceUserId)) {
    console.error("Usage: node src/scripts/biometricWriteTest.js <uid 1-65535> <deviceId digits> [--confirm]");
    process.exit(2);
  }
  if (!process.argv.includes("--confirm")) {
    console.log(`DRY RUN: would write test user uid=${uid} deviceId=${deviceUserId} name="CITN TEST". Add --confirm to write.`);
    process.exit(0);
  }
  const before = await bio.getDeviceInfo();
  await bio.setDeviceUser({ uid, userId: deviceUserId, name: "CITN TEST" });
  const after = await bio.getDeviceInfo();
  console.log(`Write acknowledged by device. userCount before=${before.userCount} after=${after.userCount}`);
  console.log(`Check the device screen: ID ${deviceUserId} (CITN TEST) should be listed, with the same digits (leading zeros kept). Then delete it on the device.`);
  process.exit(0);
})().catch((err) => {
  console.error(`FAILED [${err.code || "ERROR"}]: ${err.message}`);
  process.exit(1);
});
