const { connectDB } = require("../config/db");

/**
 * Targeted performance indexes for real query patterns:
 *
 *  - login:           UserDetail WHERE UserName = @x AND Active = 1
 *  - student courses: StudentCourseMap WHERE StudentId = @x AND Active = 1
 *  - fees:            StudentCourseFees WHERE StudentId = @x AND Active = 1
 *  - marks:           StudentMarksDetail WHERE StudentId = @x
 *  - attendance:      StudentAttendance WHERE StudentId = @x ORDER BY AttendanceDate DESC
 *  - enrollments:     CourseEnrollments ORDER BY CreatedAt DESC
 *  - certificates:    StudentCertificate ORDER BY CreatedOn DESC (list page)
 *
 * Each index is created only if missing, and failures are logged as
 * warnings (never block startup) because column layouts may differ
 * between environments.
 */

const INDEXES = [
  {
    name: "IX_UserDetail_UserName",
    table: "UserDetail",
    sql: "CREATE INDEX IX_UserDetail_UserName ON dbo.UserDetail (UserName, Active)",
  },
  {
    name: "IX_StudentCourseMap_StudentId",
    table: "StudentCourseMap",
    sql: "CREATE INDEX IX_StudentCourseMap_StudentId ON dbo.StudentCourseMap (StudentId, Active) INCLUDE (CourseId)",
  },
  {
    name: "IX_StudentCourseFees_StudentId",
    table: "StudentCourseFees",
    sql: "CREATE INDEX IX_StudentCourseFees_StudentId ON dbo.StudentCourseFees (StudentId, Active)",
  },
  {
    name: "IX_StudentMarksDetail_StudentId",
    table: "StudentMarksDetail",
    sql: "CREATE INDEX IX_StudentMarksDetail_StudentId ON dbo.StudentMarksDetail (StudentId)",
  },
  {
    name: "IX_StudentAttendance_StudentId",
    table: "StudentAttendance",
    sql: "CREATE INDEX IX_StudentAttendance_StudentId ON dbo.StudentAttendance (StudentId, AttendanceDate)",
  },
  {
    name: "IX_CourseEnrollments_CreatedAt",
    table: "CourseEnrollments",
    sql: "CREATE INDEX IX_CourseEnrollments_CreatedAt ON dbo.CourseEnrollments (CreatedAt DESC)",
  },
  {
    name: "IX_StudentCertificate_CreatedOn",
    table: "StudentCertificate",
    sql: "CREATE INDEX IX_StudentCertificate_CreatedOn ON dbo.StudentCertificate (Active, CreatedOn DESC)",
  },
];

async function indexExists(pool, table, indexName) {
  const result = await pool
    .request()
    .input("table", table)
    .input("indexName", indexName)
    .query(`
      SELECT 1 AS ok
      FROM sys.indexes i
      JOIN sys.tables t ON t.object_id = i.object_id
      WHERE t.name = @table AND i.name = @indexName
    `);
  return result.recordset.length > 0;
}

async function ensurePerformanceIndexes() {
  const pool = await connectDB();

  for (const idx of INDEXES) {
    try {
      if (!(await indexExists(pool, idx.table, idx.name))) {
        await pool.request().query(idx.sql);
        console.log(`✅ Created index ${idx.name}`);
      }
    } catch (err) {
      // Never block startup on an index problem
      console.warn(`⚠️ Skipped index ${idx.name}: ${err.message}`);
    }
  }
}

module.exports = { ensurePerformanceIndexes };
