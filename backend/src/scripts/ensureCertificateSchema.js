const { connectDB } = require("../config/db");

async function tableExists(pool, table) {
  const result = await pool
    .request()
    .input("table", table)
    .query(`
      SELECT 1 AS ok
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = 'dbo'
        AND TABLE_NAME = @table
        AND TABLE_TYPE = 'BASE TABLE'
    `);
  return result.recordset.length > 0;
}

async function columnExists(pool, table, column) {
  const result = await pool
    .request()
    .input("table", table)
    .input("column", column)
    .query(`
      SELECT 1 AS ok
      FROM INFORMATION_SCHEMA.COLUMNS
      WHERE TABLE_SCHEMA = 'dbo'
        AND TABLE_NAME = @table
        AND COLUMN_NAME = @column
    `);
  return result.recordset.length > 0;
}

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

/**
 * Ensures the persistent certificate storage schema exists.
 *
 * dbo.StudentCertificate keeps ONE permanent record per generated
 * certificate. Records survive logout / checkout / restarts because
 * they live in the same SQL Server database as the rest of the app.
 */
async function ensureCertificateSchema() {
  const pool = await connectDB();

  if (!(await tableExists(pool, "StudentCertificate"))) {
    await pool.request().query(`
      CREATE TABLE dbo.StudentCertificate (
        CertificateId       INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        CertificateNumber   NVARCHAR(40)  NOT NULL,
        StudentId           INT           NOT NULL,
        CourseId            INT           NOT NULL,
        StudentName         NVARCHAR(200) NULL,
        FathersName         NVARCHAR(200) NULL,
        CourseDuration      NVARCHAR(100) NULL,
        RegistrationNumber  NVARCHAR(100) NULL,
        EmailId             NVARCHAR(200) NULL,
        CourseName          NVARCHAR(200) NULL,
        CertificateType     NVARCHAR(50)  NOT NULL CONSTRAINT DF_StudentCertificate_Type DEFAULT ('basic'),
        Grade               NVARCHAR(5)   NULL,
        DateOfJoining       DATE          NULL,
        CompletionDate      DATE          NULL,
        IssueDate           DATE          NULL,
        DocxFileName        NVARCHAR(300) NULL,
        PdfFileName         NVARCHAR(300) NULL,
        Status              NVARCHAR(20)  NOT NULL CONSTRAINT DF_StudentCertificate_Status DEFAULT ('Issued'),
        GeneratedByUserId   INT           NULL,
        GeneratedByName     NVARCHAR(120) NULL,
        CreatedOn           DATETIME      NOT NULL CONSTRAINT DF_StudentCertificate_CreatedOn DEFAULT (GETDATE()),
        UpdatedOn           DATETIME      NULL,
        Active              BIT           NOT NULL CONSTRAINT DF_StudentCertificate_Active DEFAULT (1)
      )
    `);
    console.log("✅ Created table dbo.StudentCertificate");
  }

  // ---- Migrations for databases created before FathersName /
  //      CourseDuration were stored on the certificate record ----
  if (!(await columnExists(pool, "StudentCertificate", "FathersName"))) {
    await pool
      .request()
      .query(
        "ALTER TABLE dbo.StudentCertificate ADD FathersName NVARCHAR(200) NULL"
      );
    console.log("✅ Added column StudentCertificate.FathersName");
  }

  if (!(await columnExists(pool, "StudentCertificate", "CourseDuration"))) {
    await pool
      .request()
      .query(
        "ALTER TABLE dbo.StudentCertificate ADD CourseDuration NVARCHAR(100) NULL"
      );
    console.log("✅ Added column StudentCertificate.CourseDuration");
  }

  // Certificate numbers must never repeat.
  if (!(await indexExists(pool, "StudentCertificate", "UQ_StudentCertificate_Number"))) {
    await pool.request().query(`
      CREATE UNIQUE INDEX UQ_StudentCertificate_Number
      ON dbo.StudentCertificate (CertificateNumber)
    `);
    console.log("✅ Created unique index UQ_StudentCertificate_Number");
  }

  // Only one ACTIVE certificate per student + course + certificate type.
  if (!(await indexExists(pool, "StudentCertificate", "UQ_StudentCertificate_StudentCourseType"))) {
    await pool.request().query(`
      CREATE UNIQUE INDEX UQ_StudentCertificate_StudentCourseType
      ON dbo.StudentCertificate (StudentId, CourseId, CertificateType)
      WHERE Active = 1
    `);
    console.log("✅ Created unique index UQ_StudentCertificate_StudentCourseType");
  }

  // Speeds up admin search / student lookups.
  if (!(await indexExists(pool, "StudentCertificate", "IX_StudentCertificate_StudentId"))) {
    await pool.request().query(`
      CREATE INDEX IX_StudentCertificate_StudentId
      ON dbo.StudentCertificate (StudentId)
    `);
    console.log("✅ Created index IX_StudentCertificate_StudentId");
  }
}

module.exports = { ensureCertificateSchema };
