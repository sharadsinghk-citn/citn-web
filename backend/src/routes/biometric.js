/**
 * Biometric attendance admin API. Mounted at /api/admin/biometric.
 * Every route requires a logged-in admin (JWT + roleCheck("admin")).
 */

const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const c = require("../controllers/biometricController");

const router = express.Router();

router.use(auth);
router.use(roleCheck("admin"));

// Device
router.get("/status", c.getStatus);
router.get("/devices", c.listDevices);
router.post("/devices/test", c.testConnection);
router.post("/devices/users/refresh", c.refreshDeviceUsers);

// Users and mapping
router.get("/users", c.listUsers);
router.get("/users/unmapped", c.listUnmapped);
router.get("/users/conflicts", c.conflicts);
router.get("/users/history", c.mapHistory);
router.get("/students/search", c.searchStudents);
router.post("/users/map", c.mapUser);
router.put("/users/:id/map", c.changeMapping);

// Sync and logs
router.post("/sync", c.sync);
router.get("/device-jobs", c.deviceJobs);
router.post("/device-jobs/run", c.runDeviceJobs);
router.post("/device-jobs/backfill", c.backfillDeviceJobs);
router.get("/device/time", c.getDeviceTime);
router.post("/device/time/sync", c.setDeviceTime);
router.get("/sync/history", c.syncHistory);
router.get("/logs", c.rawLogs);

// Attendance
router.get("/attendance", c.attendanceForDate);
router.get("/attendance/report", c.report);
router.get("/attendance/student/:studentId", c.attendanceForStudent);

module.exports = router;
