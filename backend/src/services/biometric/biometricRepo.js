/**
 * SQL Server access for biometric attendance. Uses the shared mssql pool from
 * config/db.js. Every value is a parameter. No string concatenation of input.
 *
 * Requires the schema from docs/sql/biometric-schema.sql (run once in SSMS).
 */

const sql = require("mssql");

const INSERT_BATCH = 150; // 150 rows x 6 params stays far below SQL Server's 2100-parameter limit

/** Find or create the device row for this IP and port. Returns DeviceId. */
async function ensureDevice(pool, { ip, port, name, model }) {
  const r = await pool
    .request()
    .input("ip", sql.NVarChar(45), ip)
    .input("port", sql.Int, port)
    .input("name", sql.NVarChar(100), name)
    .input("model", sql.NVarChar(50), model)
    .query(`
      MERGE dbo.BiometricDevices AS t
      USING (SELECT @ip AS DeviceIP, @port AS DevicePort) AS s
        ON t.DeviceIP = s.DeviceIP AND t.DevicePort = s.DevicePort
      WHEN NOT MATCHED THEN
        INSERT (DeviceName, DeviceModel, DeviceIP, DevicePort, IsActive, CreatedOn)
        VALUES (@name, @model, @ip, @port, 1, GETDATE());
      SELECT DeviceId FROM dbo.BiometricDevices WHERE DeviceIP = @ip AND DevicePort = @port;
    `);
  return r.recordset[0].DeviceId;
}

async function markDeviceConnected(pool, deviceId) {
  await pool.request().input("id", sql.Int, deviceId).query(
    "UPDATE dbo.BiometricDevices SET LastConnectedAt = GETDATE(), UpdatedOn = GETDATE() WHERE DeviceId = @id"
  );
}

async function markDeviceSynced(pool, deviceId) {
  await pool.request().input("id", sql.Int, deviceId).query(
    "UPDATE dbo.BiometricDevices SET LastSyncAt = GETDATE(), UpdatedOn = GETDATE() WHERE DeviceId = @id"
  );
}

async function startSyncLog(pool, deviceId) {
  const r = await pool.request().input("id", sql.Int, deviceId).query(`
    INSERT INTO dbo.BiometricSyncLogs (DeviceId, SyncStartedAt, SyncStatus)
    VALUES (@id, GETDATE(), N'RUNNING');
    SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
  `);
  return r.recordset[0].Id;
}

async function finishSyncLog(pool, id, { status, fetched, inserted, skipped, error }) {
  await pool
    .request()
    .input("id", sql.Int, id)
    .input("status", sql.NVarChar(20), status)
    .input("fetched", sql.Int, fetched)
    .input("inserted", sql.Int, inserted)
    .input("skipped", sql.Int, skipped)
    .input("error", sql.NVarChar(sql.MAX), error || null)
    .query(`
      UPDATE dbo.BiometricSyncLogs
         SET SyncCompletedAt = GETDATE(), SyncStatus = @status, RecordsFetched = @fetched,
             RecordsInserted = @inserted, RecordsSkipped = @skipped, ErrorMessage = @error
       WHERE Id = @id
    `);
}

/** Device user ids that are already mapped to a CITN student on this device. */
async function loadMappings(pool, deviceId) {
  const r = await pool.request().input("d", sql.Int, deviceId).query(`
    SELECT bu.DeviceUserId, bu.StudentId, bu.RegistrationNumber
      FROM dbo.BiometricUsers bu
     WHERE bu.DeviceId = @d AND bu.StudentId IS NOT NULL
  `);
  const map = new Map();
  for (const row of r.recordset) {
    map.set(String(row.DeviceUserId).trim(), { studentId: row.StudentId, registrationNumber: row.RegistrationNumber });
  }
  return map;
}

/**
 * Insert punches that are not already stored. The NOT EXISTS check makes a
 * re-run of the same fetch insert nothing. Returns the number actually inserted.
 */
async function insertRawPunches(pool, deviceId, punches) {
  let inserted = 0;
  for (let i = 0; i < punches.length; i += INSERT_BATCH) {
    const batch = punches.slice(i, i + INSERT_BATCH);
    const req = pool.request().input("d", sql.Int, deviceId);
    const values = batch.map((p, idx) => {
      req.input(`u${idx}`, sql.NVarChar(20), String(p.deviceUserId).trim());
      req.input(`t${idx}`, sql.DateTime, p.recordTime);
      req.input(`p${idx}`, sql.Int, p.punchState == null ? null : Number(p.punchState));
      req.input(`v${idx}`, sql.Int, p.verifyType == null ? null : Number(p.verifyType));
      return `(@d, @u${idx}, @t${idx}, @v${idx}, @p${idx})`;
    });
    const r = await req.query(`
      INSERT INTO dbo.BiometricRawLogs (DeviceId, DeviceUserId, PunchDateTime, VerificationType, PunchType)
      SELECT v.DeviceId, v.DeviceUserId, v.PunchDateTime, v.VerificationType, v.PunchType
        FROM (VALUES ${values.join(",")}) AS v (DeviceId, DeviceUserId, PunchDateTime, VerificationType, PunchType)
       WHERE NOT EXISTS (
         SELECT 1 FROM dbo.BiometricRawLogs r
          WHERE r.DeviceId = v.DeviceId AND r.DeviceUserId = v.DeviceUserId AND r.PunchDateTime = v.PunchDateTime
       )
    `);
    inserted += r.rowsAffected[0] || 0;
  }
  return inserted;
}

/** Stored punches for a device in [from, to). Used to recompute whole days, not just new rows. */
async function loadRawPunches(pool, deviceId, from, to) {
  const r = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .input("from", sql.DateTime, from)
    .input("to", sql.DateTime, to)
    .query(`
      SELECT DeviceUserId, PunchDateTime AS recordTime
        FROM dbo.BiometricRawLogs
       WHERE DeviceId = @d AND PunchDateTime >= @from AND PunchDateTime < @to
    `);
  return r.recordset.map((row) => ({ deviceUserId: row.DeviceUserId, recordTime: row.recordTime }));
}

/**
 * Create or replace the biometric attendance row for (student, day).
 * Only rows with Source = 'BIOMETRIC' are touched. Teacher rows are never changed.
 */
async function upsertBiometricDay(pool, row) {
  await pool
    .request()
    .input("StudentId", sql.Int, row.studentId)
    .input("Day", sql.Date, row.day)
    .input("DayTs", sql.DateTime, row.day)
    .input("In", sql.NVarChar(50), row.checkIn)
    .input("Out", sql.NVarChar(50), row.checkOut)
    .query(`
      MERGE dbo.StudentAttendance AS t
      USING (SELECT @StudentId AS StudentId, @Day AS AttendanceDay) AS s
         ON t.StudentId = s.StudentId AND t.AttendanceDay = s.AttendanceDay AND t.Source = N'BIOMETRIC'
      WHEN MATCHED THEN
        UPDATE SET AttendanceDate = @DayTs, CheckInTime = @In, CheckOutTime = @Out,
                   Checked = 1, Active = 1, UpdatedOn = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (StudentId, CourseId, AttendanceDate, TimeTableId, Checked, CheckInTime, CheckOutTime, Active, Source, CreatedOn)
        VALUES (@StudentId, NULL, @DayTs, NULL, 1, @In, @Out, 1, N'BIOMETRIC', GETDATE());
    `);
}


/** Earliest and latest stored punch for a device, or null when there are none. */
async function punchBounds(pool, deviceId) {
  const r = await pool.request().input("d", sql.Int, deviceId).query(`
    SELECT MIN(PunchDateTime) AS first, MAX(PunchDateTime) AS last
      FROM dbo.BiometricRawLogs WHERE DeviceId = @d
  `);
  const row = r.recordset[0];
  if (!row || !row.first) return null;
  return { first: row.first, last: row.last };
}

/**
 * Replace every BIOMETRIC attendance row in [from, to) with `rows`, in one
 * transaction. Rows written by teachers (Source NULL or other) are never touched.
 * Rows that no longer have a mapped punch on that day are removed.
 */
async function replaceBiometricRange(pool, from, to, rows) {
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx)
      .input("from", sql.DateTime, from)
      .input("to", sql.DateTime, to)
      .query(`
        DELETE FROM dbo.StudentAttendance
         WHERE Source = N'BIOMETRIC' AND AttendanceDate >= @from AND AttendanceDate < @to
      `);

    for (let i = 0; i < rows.length; i += INSERT_BATCH) {
      const batch = rows.slice(i, i + INSERT_BATCH);
      const req = new sql.Request(tx);
      const values = batch.map((row, idx) => {
        req.input(`s${idx}`, sql.Int, row.studentId);
        req.input(`d${idx}`, sql.DateTime, row.day);
        req.input(`in${idx}`, sql.NVarChar(50), row.checkIn);
        req.input(`out${idx}`, sql.NVarChar(50), row.checkOut);
        return `(@s${idx}, @d${idx}, @in${idx}, @out${idx})`;
      });
      await req.query(`
        INSERT INTO dbo.StudentAttendance (StudentId, CourseId, AttendanceDate, TimeTableId, Checked, CheckInTime, CheckOutTime, Active, Source, CreatedOn)
        SELECT v.StudentId, NULL, v.Day, NULL, 1, v.CheckIn, v.CheckOut, 1, N'BIOMETRIC', GETDATE()
          FROM (VALUES ${values.join(",")}) AS v (StudentId, Day, CheckIn, CheckOut)
      `);
    }
    await tx.commit();
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}

/** Queue a device-user write for a student. A duplicate pending job is not added twice. */
async function insertDeviceJob(pool, { deviceId, studentId }) {
  await pool
    .request()
    .input("d", sql.Int, deviceId)
    .input("s", sql.Int, studentId)
    .input("a", sql.NVarChar(20), "UPSERT_USER")
    .query(`
      IF NOT EXISTS (SELECT 1 FROM dbo.BiometricDeviceJobs
                      WHERE DeviceId = @d AND StudentId = @s AND Action = @a AND Status = 'PENDING')
        INSERT INTO dbo.BiometricDeviceJobs (DeviceId, StudentId, Action, Status)
        VALUES (@d, @s, @a, 'PENDING');
    `);
}

/** Pending jobs that still have attempts left. Names are read from StudentRegistration. */
async function loadPendingDeviceJobs(pool, deviceId, maxAttempts, limit = 20) {
  const r = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .input("max", sql.Int, maxAttempts)
    .input("lim", sql.Int, limit)
    .query(`
      SELECT TOP (@lim) j.Id, j.StudentId, j.Attempts,
             sr.StudentFirstName, sr.StudentLastName, sr.RegistrationNumber
        FROM dbo.BiometricDeviceJobs j
        LEFT JOIN dbo.StudentRegistration sr ON sr.StudentId = j.StudentId
       WHERE j.DeviceId = @d AND j.Status = 'PENDING' AND j.Attempts < @max
       ORDER BY j.Id;
    `);
  return r.recordset;
}

async function markDeviceJob(pool, id, { status, attempts, error }) {
  await pool
    .request()
    .input("id", sql.Int, id)
    .input("st", sql.NVarChar(20), status)
    .input("at", sql.Int, attempts)
    .input("err", sql.NVarChar(500), error || null)
    .query(`
      UPDATE dbo.BiometricDeviceJobs
         SET Status = @st, Attempts = @at, LastError = @err, UpdatedOn = GETDATE(),
             DoneOn = CASE WHEN @st = 'DONE' THEN GETDATE() ELSE DoneOn END
       WHERE Id = @id;
    `);
}

/**
 * Map device user -> student after the device write succeeded. Never maps by name.
 * Refuses (throws) if that device user is already mapped to a different student.
 */
async function ensureDeviceMapping(pool, { deviceId, studentId, deviceUserId, registrationNumber }) {
  await pool
    .request()
    .input("d", sql.Int, deviceId)
    .input("s", sql.Int, studentId)
    .input("u", sql.NVarChar(20), deviceUserId)
    .input("rn", sql.NVarChar(50), registrationNumber || null)
    .query(`
      IF EXISTS (SELECT 1 FROM dbo.BiometricUsers
                  WHERE DeviceId = @d AND DeviceUserId = @u AND StudentId IS NOT NULL AND StudentId <> @s)
        THROW 51001, 'DEVICE_USER_CONFLICT', 1;
      IF EXISTS (SELECT 1 FROM dbo.BiometricUsers WHERE DeviceId = @d AND DeviceUserId = @u)
        UPDATE dbo.BiometricUsers
           SET StudentId = @s, RegistrationNumber = @rn, UpdatedOn = GETDATE()
         WHERE DeviceId = @d AND DeviceUserId = @u;
      ELSE
        INSERT INTO dbo.BiometricUsers (DeviceId, DeviceUserId, StudentId, RegistrationNumber)
        VALUES (@d, @u, @s, @rn);
    `);
}

/** Counts per status plus the latest jobs. No names: only ids, status and error codes. */
async function listDeviceJobs(pool, deviceId, limit = 50) {
  const counts = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .query(`SELECT Status, COUNT(*) AS Cnt FROM dbo.BiometricDeviceJobs WHERE DeviceId = @d GROUP BY Status;`);
  const jobs = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .input("lim", sql.Int, limit)
    .query(`
      SELECT TOP (@lim) Id, StudentId, Status, Attempts, LastError, CreatedOn, UpdatedOn, DoneOn
        FROM dbo.BiometricDeviceJobs
       WHERE DeviceId = @d
       ORDER BY Id DESC;
    `);
  return { counts: counts.recordset, jobs: jobs.recordset };
}

/**
 * True if this device ID would clash with another student, so the device user must not be written.
 * Checks (a) device mappings and (b) every other registration whose number ends with the same digits.
 * Conservative: a clash with any other registration blocks the write, even if that student is not yet on the device.
 */
async function findDeviceIdCollision(pool, { deviceId, studentId, deviceUserId }) {
  const mapped = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .input("s", sql.Int, studentId)
    .input("u", sql.NVarChar(20), deviceUserId)
    .query(`SELECT COUNT(*) AS Cnt FROM dbo.BiometricUsers
             WHERE DeviceId = @d AND DeviceUserId = @u AND (StudentId IS NULL OR StudentId <> @s);`);
  if ((mapped.recordset[0]?.Cnt || 0) > 0) return true;

  const regs = await pool
    .request()
    .input("s", sql.Int, studentId)
    .input("pat", sql.NVarChar(30), `%${deviceUserId}`)
    .query(`SELECT RegistrationNumber FROM dbo.StudentRegistration
             WHERE StudentId <> @s AND RegistrationNumber LIKE @pat;`);
  // Exact digit check in JS (LIKE can over-match, which is the safe direction here).
  return regs.recordset.some((r) => String(r.RegistrationNumber || "").replace(/\D/g, "").slice(-4) === deviceUserId);
}

/** The device user this student already has on this device, or null. */
async function findStudentMapping(pool, { deviceId, studentId }) {
  const r = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .input("s", sql.Int, studentId)
    .query(`SELECT TOP 1 DeviceUserId FROM dbo.BiometricUsers WHERE DeviceId = @d AND StudentId = @s;`);
  return r.recordset[0] || null;
}

// Fixed SQL fragments (no user input). Eligible = active registration with a registration number.
const BF_FROM = `
  FROM dbo.StudentRegistration sr
 WHERE sr.Active = 1
   AND sr.RegistrationNumber IS NOT NULL
   AND LTRIM(RTRIM(sr.RegistrationNumber)) <> ''`;
const BF_MAPPED = `EXISTS (SELECT 1 FROM dbo.BiometricUsers u WHERE u.DeviceId = @d AND u.StudentId = sr.StudentId)`;
const BF_HAS_JOB = `EXISTS (SELECT 1 FROM dbo.BiometricDeviceJobs j WHERE j.DeviceId = @d AND j.StudentId = sr.StudentId)`;

/** Dry-run numbers for the backfill. Writes nothing. */
async function backfillCounts(pool, deviceId) {
  const r = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .query(`
      SELECT COUNT(*) AS Eligible,
             SUM(f.Mapped) AS AlreadyMapped,
             SUM(CASE WHEN f.Mapped = 0 AND f.HasJob = 1 THEN 1 ELSE 0 END) AS AlreadyQueued,
             SUM(CASE WHEN f.Mapped = 0 AND f.HasJob = 0 THEN 1 ELSE 0 END) AS ToQueue
        FROM (
          SELECT CASE WHEN ${BF_MAPPED} THEN 1 ELSE 0 END AS Mapped,
                 CASE WHEN ${BF_HAS_JOB} THEN 1 ELSE 0 END AS HasJob
          ${BF_FROM}
        ) f;
    `);
  const row = r.recordset[0] || {};
  return {
    eligible: row.Eligible || 0,
    alreadyMapped: row.AlreadyMapped || 0,
    alreadyQueued: row.AlreadyQueued || 0,
    toQueue: row.ToQueue || 0,
  };
}

/**
 * Queue every eligible student who is not mapped and has no job yet.
 * Idempotent: running it again adds nothing new. Returns the number of rows inserted.
 */
async function backfillQueue(pool, deviceId) {
  const r = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .query(`
      INSERT INTO dbo.BiometricDeviceJobs (DeviceId, StudentId, Action, Status)
      SELECT @d, sr.StudentId, 'UPSERT_USER', 'PENDING'
      ${BF_FROM}
        AND NOT ${BF_MAPPED}
        AND NOT ${BF_HAS_JOB};
    `);
  return r.rowsAffected?.[0] || 0;
}

module.exports = {
  backfillCounts,
  backfillQueue,
  findStudentMapping,
  findDeviceIdCollision,
  insertDeviceJob,
  loadPendingDeviceJobs,
  markDeviceJob,
  ensureDeviceMapping,
  listDeviceJobs,
  ensureDevice,
  markDeviceConnected,
  markDeviceSynced,
  startSyncLog,
  finishSyncLog,
  loadMappings,
  insertRawPunches,
  loadRawPunches,
  upsertBiometricDay,
  punchBounds,
  replaceBiometricRange,
  INSERT_BATCH,
};
