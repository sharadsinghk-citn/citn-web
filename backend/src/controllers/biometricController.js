/**
 * HTTP handlers for the biometric attendance admin API.
 * Mounted at /api/admin/biometric (auth + roleCheck("admin") in routes/biometric.js).
 */

const sql = require("mssql");
const { connectDB } = require("../config/db");
const bio = require("../services/biometricService");
const repo = require("../services/biometric/biometricRepo");
const calc = require("../services/biometric/attendanceCalc");
const mapping = require("../services/biometric/biometricMappingService");
const { runDeviceJobsExclusive, writeEnabled } = require("../services/biometric/deviceJobService");
const { runExclusive: runDeviceLock } = require("../services/biometric/biometricSyncService");
const timeUtil = require("../services/biometric/deviceTime");
const {
  runSync,
  isSyncRunning,
  SyncError,
  recomputeAll,
  runExclusive,
  getConfiguredDeviceId,
  recomputeWindowDays,
} = require("../services/biometric/biometricSyncService");
const { isEnabled: isAutoSyncEnabled, configuredInterval } = require("../services/biometric/biometricScheduler");

const MAX_RANGE_DAYS = 366;

const fail = (res, err) => {
  const status = err.status || (err.code === "SYNC_BUSY" ? 409 : 500);
  return res.status(status).json({ message: err.message, code: err.code || "ERROR" });
};

const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    fail(res, err);
  }
};

/** Parse YYYY-MM-DD into a local Date at midnight. Returns null if missing. */
function parseDay(value, name) {
  if (value == null || value === "") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!m) {
    const err = new Error(`${name} must be YYYY-MM-DD.`);
    err.status = 400;
    err.code = "BAD_DATE";
    throw err;
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function parseRange(query) {
  const from = parseDay(query.from, "from") || parseDay(query.date, "date");
  const to = parseDay(query.to, "to") || from;
  if (!from) {
    const err = new Error("Give from and to (YYYY-MM-DD), or date.");
    err.status = 400;
    err.code = "BAD_RANGE";
    throw err;
  }
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1);
  const days = Math.round((end - from) / 86400000);
  if (days <= 0 || days > MAX_RANGE_DAYS) {
    const err = new Error(`Range must be 1 to ${MAX_RANGE_DAYS} days.`);
    err.status = 400;
    err.code = "BAD_RANGE";
    throw err;
  }
  return { from, end };
}

/** The configured device (BIOMETRIC_DEVICE_IP / PORT), created in the DB on first use. */
const configuredDeviceId = (pool) => getConfiguredDeviceId(pool);

/**
 * After a mapping change, rebuild attendance for all stored punches so the change is
 * visible at once. Waits up to 60s for a running sync to finish.
 */
async function rebuildAfterMapping(pool, deviceId) {
  const r = await runExclusive(() => recomputeAll({ pool, deviceId }), { waitMs: 60000 });
  return { daysWritten: r.daysWritten, unmapped: r.unmapped };
}

// ---- Device ---------------------------------------------------------------

exports.getStatus = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  const connection = await bio.checkConnection();
  if (connection.ok) await repo.markDeviceConnected(pool, deviceId);
  res.json({
    deviceId,
    ip: process.env.BIOMETRIC_DEVICE_IP || null,
    connection,
    syncRunning: isSyncRunning(),
    autoSync: { enabled: isAutoSyncEnabled(), intervalSeconds: Math.round(configuredInterval() / 1000) },
    recomputeWindowDays: recomputeWindowDays(),
  });
});

exports.listDevices = wrap(async (req, res) => {
  const pool = await connectDB();
  await configuredDeviceId(pool);
  const r = await pool.request().query(`
    SELECT DeviceId, DeviceName, DeviceModel, DeviceIP, DevicePort, DeviceSerialNumber, FirmwareVersion,
           Platform, IsActive, LastConnectedAt, LastSyncAt, CreatedOn
      FROM dbo.BiometricDevices ORDER BY DeviceId
  `);
  res.json({ devices: r.recordset });
});

/** Connection test. Returns device info and counts, never throws to the client. */
exports.testConnection = wrap(async (req, res) => {
  try {
    const info = await bio.getDeviceInfo();
    res.json({ ok: true, userCount: info.userCount, logCount: info.logCount, logCapacity: info.capacity });
  } catch (err) {
    res.status(502).json({ ok: false, code: err.code || "CONNECT", message: err.message });
  }
});

/** Pull device users and add unseen ones to CITN. Existing mappings are not changed. */
exports.refreshDeviceUsers = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  const users = await bio.getDeviceUsers();
  const added = await mapping.addDeviceUsers(pool, deviceId, users);
  res.json({ deviceUsers: users.length, added });
});

// ---- Users and mapping ----------------------------------------------------

exports.listUsers = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  const filter = ["all", "mapped", "unmapped"].includes(req.query.filter) ? req.query.filter : "all";
  const users = await mapping.listBiometricUsers(pool, { deviceId, filter, search: req.query.search });
  res.json({ users });
});

exports.listUnmapped = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  const users = await mapping.listBiometricUsers(pool, { deviceId, filter: "unmapped" });
  res.json({ users });
});

exports.searchStudents = wrap(async (req, res) => {
  const pool = await connectDB();
  const students = await mapping.searchStudents(pool, req.query.q);
  res.json({ students });
});

exports.mapUser = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  const result = await mapping.setMapping(pool, {
    deviceId,
    deviceUserId: req.body?.deviceUserId,
    studentId: req.body?.studentId ?? null,
    actorId: req.user?.UserId ?? null,
  });
  res.json({ ...result, recompute: await rebuildAfterMapping(pool, deviceId) });
});

/** PUT /users/:id/map. Body: { studentId }, or null to unmap. */
exports.changeMapping = wrap(async (req, res) => {
  const pool = await connectDB();
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error("Invalid id.");
    err.status = 400;
    err.code = "BAD_REQUEST";
    throw err;
  }
  const row = await pool.request().input("id", sql.Int, id).query(
    "SELECT DeviceId, DeviceUserId FROM dbo.BiometricUsers WHERE Id = @id"
  );
  if (!row.recordset[0]) {
    const err = new Error("Biometric user not found.");
    err.status = 404;
    err.code = "NOT_FOUND";
    throw err;
  }
  const deviceId = row.recordset[0].DeviceId;
  const result = await mapping.setMapping(pool, {
    deviceId,
    deviceUserId: row.recordset[0].DeviceUserId,
    studentId: req.body?.studentId ?? null,
    actorId: req.user?.UserId ?? null,
  });
  res.json({ ...result, recompute: await rebuildAfterMapping(pool, deviceId) });
});

exports.conflicts = wrap(async (req, res) => {
  const pool = await connectDB();
  res.json(await mapping.findConflicts(pool));
});

exports.mapHistory = wrap(async (req, res) => {
  const pool = await connectDB();
  const history = await mapping.listMapHistory(pool, { deviceUserId: req.query.deviceUserId, limit: req.query.limit });
  res.json({ history });
});

// ---- Sync and logs --------------------------------------------------------

exports.sync = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  const result = await runSync({ pool, deviceId });
  res.status(result.status === "FAILED" ? 502 : 200).json(result);
});

/** Device push queue: counts per status and latest jobs. No names. */
exports.deviceJobs = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  res.json(await repo.listDeviceJobs(pool, deviceId));
});

/** Run the queue now (same rules as the timer). */
exports.runDeviceJobs = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  res.json(await runDeviceJobsExclusive(pool, deviceId));
});

/**
 * Queue existing active students for the device. Dry run by default: send { "dryRun": false } to queue.
 * Queueing does not write to the device. The worker still needs BIOMETRIC_DEVICE_WRITE_ENABLED=true.
 */
exports.backfillDeviceJobs = wrap(async (req, res) => {
  const pool = await connectDB();
  const deviceId = await configuredDeviceId(pool);
  const dryRun = req.body?.dryRun !== false;
  const counts = await repo.backfillCounts(pool, deviceId);
  if (dryRun) return res.json({ dryRun: true, ...counts });
  const queued = await repo.backfillQueue(pool, deviceId);
  res.json({ dryRun: false, ...counts, queued });
});

/** Device clock vs server clock (IST). Read-only. */
exports.getDeviceTime = wrap(async (req, res) => {
  const device = await bio.getDeviceTime();
  const server = timeUtil.wallClockParts(new Date(), timeUtil.DEFAULT_TZ);
  res.json({
    timezone: timeUtil.DEFAULT_TZ,
    deviceTime: timeUtil.formatDeviceTime(device),
    serverTime: timeUtil.formatDeviceTime(server),
    driftSeconds: timeUtil.driftSeconds(device, server),
  });
});

/**
 * Set the device clock to server time (IST). Needs BIOMETRIC_DEVICE_WRITE_ENABLED=true and { "confirm": true }.
 * Reads the clock back afterwards so the result is verified.
 */
exports.setDeviceTime = wrap(async (req, res) => {
  if (req.body?.confirm !== true) {
    return res.status(400).json({ message: 'Send {"confirm": true} to set the device clock to server time.' });
  }
  if (!writeEnabled()) {
    return res.status(403).json({ message: "Device writes are disabled (BIOMETRIC_DEVICE_WRITE_ENABLED=false)." });
  }
  const result = await runDeviceLock(async () => {
    const server = timeUtil.wallClockParts(new Date(), timeUtil.DEFAULT_TZ);
    await bio.setDeviceTime(server);
    const after = await bio.getDeviceTime();
    const serverNow = timeUtil.wallClockParts(new Date(), timeUtil.DEFAULT_TZ);
    return {
      deviceTime: timeUtil.formatDeviceTime(after),
      serverTime: timeUtil.formatDeviceTime(serverNow),
      driftSeconds: timeUtil.driftSeconds(after, serverNow),
    };
  }, { waitMs: 30000 });
  res.json(result);
});

exports.syncHistory = wrap(async (req, res) => {
  const pool = await connectDB();
  const r = await pool.request().query(`
    SELECT TOP (50) Id, DeviceId, SyncStartedAt, SyncCompletedAt, RecordsFetched, RecordsInserted,
           RecordsSkipped, SyncStatus, ErrorMessage
      FROM dbo.BiometricSyncLogs ORDER BY Id DESC
  `);
  res.json({ runs: r.recordset });
});

/** Raw punches as stored. Filter by date range and optional device user id. */
exports.rawLogs = wrap(async (req, res) => {
  const pool = await connectDB();
  const { from, end } = parseRange(req.query);
  const deviceId = await configuredDeviceId(pool);
  const req2 = pool.request()
    .input("d", sql.Int, deviceId)
    .input("from", sql.DateTime, from)
    .input("to", sql.DateTime, end);
  let filter = "";
  if (req.query.deviceUserId) {
    req2.input("u", sql.NVarChar(20), String(req.query.deviceUserId).trim());
    filter = "AND DeviceUserId = @u";
  }
  const r = await req2.query(`
    SELECT TOP (1000) Id, DeviceUserId, PunchDateTime, VerificationType, PunchType, CreatedOn
      FROM dbo.BiometricRawLogs
     WHERE DeviceId = @d AND PunchDateTime >= @from AND PunchDateTime < @to ${filter}
     ORDER BY PunchDateTime DESC
  `);
  res.json({ logs: r.recordset });
});

// ---- Attendance -----------------------------------------------------------

/** Biometric attendance rows already written for a date (Source = BIOMETRIC). */
exports.attendanceForDate = wrap(async (req, res) => {
  const pool = await connectDB();
  const day = parseDay(req.query.date, "date") || parseDay(calc.dayKey(new Date()), "date");
  const r = await pool.request().input("day", sql.Date, day).query(`
    SELECT a.Id, a.StudentId, s.RegistrationNumber, s.StudentFirstName, s.StudentLastName,
           a.AttendanceDate, a.CheckInTime, a.CheckOutTime, a.Checked
      FROM dbo.StudentAttendance a
      LEFT JOIN dbo.StudentRegistration s ON s.StudentId = a.StudentId
     WHERE a.Source = N'BIOMETRIC' AND a.AttendanceDay = @day
     ORDER BY s.StudentFirstName, s.StudentLastName
  `);
  res.json({ date: calc.dayKey(day), rows: r.recordset });
});

exports.attendanceForStudent = wrap(async (req, res) => {
  const pool = await connectDB();
  const studentId = Number(req.params.studentId);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    const err = new Error("Invalid student id.");
    err.status = 400;
    err.code = "BAD_REQUEST";
    throw err;
  }
  const { from, end } = parseRange(req.query);
  const r = await pool
    .request()
    .input("s", sql.Int, studentId)
    .input("from", sql.DateTime, from)
    .input("to", sql.DateTime, end)
    .query(`
      SELECT Id, AttendanceDate, CheckInTime, CheckOutTime, Checked
        FROM dbo.StudentAttendance
       WHERE StudentId = @s AND Source = N'BIOMETRIC'
         AND AttendanceDate >= @from AND AttendanceDate < @to
       ORDER BY AttendanceDate DESC
    `);
  res.json({ studentId, rows: r.recordset });
});

/**
 * Attendance report computed from RAW punches (working minutes and late minutes are
 * calculated here; they are not stored in StudentAttendance).
 */
exports.report = wrap(async (req, res) => {
  const pool = await connectDB();
  const { from, end } = parseRange(req.query);
  const deviceId = await configuredDeviceId(pool);
  const [punches, mappings] = await Promise.all([
    repo.loadRawPunches(pool, deviceId, from, end),
    repo.loadMappings(pool, deviceId),
  ]);
  const { rows, skippedUnmapped } = calc.buildDailyAttendance(punches, mappings, {
    lateAfter: process.env.BIOMETRIC_LATE_AFTER || undefined,
  });
  res.json({
    from: calc.dayKey(from),
    to: calc.dayKey(new Date(end - 1)),
    rows: rows.map((r) => ({
      studentId: r.studentId,
      registrationNumber: r.registrationNumber,
      day: calc.dayKey(r.day),
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      workingMinutes: r.workingMinutes,
      lateMinutes: r.lateMinutes,
      punchCount: r.punchCount,
    })),
    unmappedPunches: skippedUnmapped,
  });
});
