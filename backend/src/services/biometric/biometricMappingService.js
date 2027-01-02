/**
 * Mapping between biometric device user ids and CITN students.
 *
 * Rules:
 *   - Mapping is always set by an admin with an explicit student id. Nothing is matched by name.
 *   - One student maps to at most one device user per device (enforced here and by a unique index).
 *   - Every change writes a row to BiometricUserMapHistory (old value, new value, who, when).
 *   - Only Active students can be mapped.
 */

const sql = require("mssql");

class MappingError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "MappingError";
    this.status = status;
    this.code = code;
  }
}

async function listBiometricUsers(pool, { deviceId, filter = "all", search = "" } = {}) {
  const where = ["bu.DeviceId = @d"];
  if (filter === "mapped") where.push("bu.StudentId IS NOT NULL");
  if (filter === "unmapped") where.push("bu.StudentId IS NULL");
  const term = String(search || "").trim();
  if (term) where.push("(bu.DeviceUserId LIKE @q OR bu.RegistrationNumber LIKE @q OR s.StudentFirstName LIKE @q OR s.StudentLastName LIKE @q)");

  const req = pool.request().input("d", sql.Int, deviceId);
  if (term) req.input("q", sql.NVarChar(120), `%${term}%`);
  const r = await req.query(`
    SELECT bu.Id, bu.DeviceUserId, bu.StudentId, bu.RegistrationNumber, bu.CreatedOn, bu.UpdatedOn,
           s.StudentFirstName, s.StudentLastName
      FROM dbo.BiometricUsers bu
      LEFT JOIN dbo.StudentRegistration s ON s.StudentId = bu.StudentId
     WHERE ${where.join(" AND ")}
     ORDER BY bu.DeviceUserId
  `);
  return r.recordset;
}

/** Active students to pick from. Searches registration number or name. Capped at 50 rows. */
async function searchStudents(pool, search) {
  const term = String(search || "").trim();
  if (term.length < 2) throw new MappingError("Type at least 2 characters to search students.", 400, "BAD_SEARCH");
  const r = await pool
    .request()
    .input("q", sql.NVarChar(120), `%${term}%`)
    .query(`
      SELECT TOP (50) StudentId, RegistrationNumber, StudentFirstName, StudentLastName
        FROM dbo.StudentRegistration
       WHERE Active = 1
         AND (RegistrationNumber LIKE @q OR StudentFirstName LIKE @q OR StudentLastName LIKE @q)
       ORDER BY StudentFirstName, StudentLastName
    `);
  return r.recordset;
}

/**
 * Add device users that the device reports but CITN has not seen yet.
 * Existing rows and their mappings are never changed.
 */
async function addDeviceUsers(pool, deviceId, deviceUsers) {
  let added = 0;
  for (const u of deviceUsers) {
    const id = String(u.deviceUserId).trim();
    if (!id) continue;
    const r = await pool
      .request()
      .input("d", sql.Int, deviceId)
      .input("u", sql.NVarChar(20), id)
      .query(`
        IF NOT EXISTS (SELECT 1 FROM dbo.BiometricUsers WHERE DeviceId = @d AND DeviceUserId = @u)
        BEGIN
          INSERT INTO dbo.BiometricUsers (DeviceId, DeviceUserId, CreatedOn) VALUES (@d, @u, GETDATE());
          SELECT 1 AS Added;
        END
        ELSE SELECT 0 AS Added;
      `);
    added += r.recordset[0].Added;
  }
  return added;
}

/**
 * Set, change or clear the student for one device user.
 * Pass studentId = null to unmap.
 *
 * @param {object} p
 * @param {number} p.deviceId
 * @param {string} p.deviceUserId
 * @param {number|null} p.studentId
 * @param {number|null} p.actorId   admin user id (for audit)
 */
async function setMapping(pool, { deviceId, deviceUserId, studentId, actorId }) {
  const devUser = String(deviceUserId || "").trim();
  if (!devUser) throw new MappingError("deviceUserId is required.", 400, "BAD_REQUEST");
  const sid = studentId == null ? null : Number(studentId);
  if (sid !== null && (!Number.isInteger(sid) || sid <= 0)) {
    throw new MappingError("studentId must be a positive integer or null.", 400, "BAD_REQUEST");
  }

  let registrationNumber = null;
  if (sid !== null) {
    const st = await pool.request().input("s", sql.Int, sid).query(`
      SELECT StudentId, RegistrationNumber, Active FROM dbo.StudentRegistration WHERE StudentId = @s
    `);
    const row = st.recordset[0];
    if (!row) throw new MappingError("Student not found.", 404, "STUDENT_NOT_FOUND");
    if (!row.Active) throw new MappingError("Student is not active. Only active students can be mapped.", 422, "STUDENT_INACTIVE");
    registrationNumber = row.RegistrationNumber || null;

    const taken = await pool
      .request()
      .input("d", sql.Int, deviceId)
      .input("s", sql.Int, sid)
      .input("u", sql.NVarChar(20), devUser)
      .query(`
        SELECT DeviceUserId FROM dbo.BiometricUsers
         WHERE DeviceId = @d AND StudentId = @s AND DeviceUserId <> @u
      `);
    if (taken.recordset.length) {
      throw new MappingError(
        `This student is already mapped to device user ${taken.recordset[0].DeviceUserId}. Unmap that first.`,
        409,
        "STUDENT_ALREADY_MAPPED"
      );
    }
  }

  // Ensure the row exists, then read its current value.
  await addDeviceUsers(pool, deviceId, [{ deviceUserId: devUser }]);
  const cur = await pool
    .request()
    .input("d", sql.Int, deviceId)
    .input("u", sql.NVarChar(20), devUser)
    .query("SELECT Id, StudentId FROM dbo.BiometricUsers WHERE DeviceId = @d AND DeviceUserId = @u");
  const existing = cur.recordset[0];

  if ((existing.StudentId ?? null) === sid) {
    return { id: existing.Id, changed: false, studentId: sid };
  }

  await pool
    .request()
    .input("id", sql.Int, existing.Id)
    .input("d", sql.Int, deviceId)
    .input("old", sql.Int, existing.StudentId)
    .input("new", sql.Int, sid)
    .input("actor", sql.Int, actorId ?? null)
    .query(`
      INSERT INTO dbo.BiometricUserMapHistory (BiometricUserId, DeviceId, DeviceUserId, OldStudentId, NewStudentId, ChangedBy, ChangedOn)
      VALUES (@id, @d, (SELECT DeviceUserId FROM dbo.BiometricUsers WHERE Id = @id), @old, @new, @actor, GETDATE());
    `);

  await pool
    .request()
    .input("id", sql.Int, existing.Id)
    .input("s", sql.Int, sid)
    .input("rn", sql.NVarChar(50), registrationNumber)
    .query(`
      UPDATE dbo.BiometricUsers
         SET StudentId = @s, RegistrationNumber = @rn, UpdatedOn = GETDATE()
       WHERE Id = @id
    `);

  return { id: existing.Id, changed: true, studentId: sid };
}

/** Mapping problems for the admin to fix. */
async function findConflicts(pool) {
  const dupStudents = await pool.request().query(`
    SELECT bu.StudentId, COUNT(*) AS DeviceUserCount, STRING_AGG(bu.DeviceUserId, ', ') AS DeviceUserIds
      FROM dbo.BiometricUsers bu
     WHERE bu.StudentId IS NOT NULL
     GROUP BY bu.StudentId
    HAVING COUNT(*) > 1
  `);
  const dupDeviceUsers = await pool.request().query(`
    SELECT DeviceId, DeviceUserId, COUNT(*) AS Rows
      FROM dbo.BiometricUsers
     GROUP BY DeviceId, DeviceUserId
    HAVING COUNT(*) > 1
  `);
  return { studentsWithMultipleDeviceUsers: dupStudents.recordset, duplicateDeviceUsers: dupDeviceUsers.recordset };
}

async function listMapHistory(pool, { deviceUserId, limit = 100 } = {}) {
  const req = pool.request().input("n", sql.Int, Math.min(Math.max(Number(limit) || 100, 1), 500));
  let filter = "";
  if (deviceUserId) {
    req.input("u", sql.NVarChar(20), String(deviceUserId).trim());
    filter = "WHERE h.DeviceUserId = @u";
  }
  const r = await req.query(`
    SELECT TOP (@n) h.Id, h.DeviceUserId, h.OldStudentId, h.NewStudentId, h.ChangedBy, h.ChangedOn
      FROM dbo.BiometricUserMapHistory h
      ${filter}
     ORDER BY h.ChangedOn DESC, h.Id DESC
  `);
  return r.recordset;
}

module.exports = {
  MappingError,
  listBiometricUsers,
  searchStudents,
  addDeviceUsers,
  setMapping,
  findConflicts,
  listMapHistory,
};
