-- =============================================================================
-- CITN INSTITUTE — BIOMETRIC ATTENDANCE (eSSL X2008) SCHEMA
-- SQL Server 2022 · database: institutedb
--
-- Run in SSMS against institutedb, or:  sqlcmd -S <server> -d institutedb -E -i biometric-schema.sql
--
-- Safe to run multiple times (idempotent). Strictly additive:
--   * creates 4 new tables
--   * adds 2 nullable columns + 1 unique filtered index to dbo.StudentAttendance
--   * never drops, truncates, or updates existing student/course/attendance rows
--
-- BEFORE RUNNING: take a backup (see docs/OPENWA_NO_DOCKER.md or the guide in chat).
-- =============================================================================

SET NOCOUNT ON;

-- 1. dbo.BiometricDevices -----------------------------------------------------
IF OBJECT_ID('dbo.BiometricDevices', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.BiometricDevices (
    DeviceId            INT           IDENTITY(1,1) NOT NULL CONSTRAINT PK_BiometricDevices PRIMARY KEY,
    DeviceName          NVARCHAR(100) NOT NULL,
    DeviceModel         NVARCHAR(50)  NULL,
    DeviceIP            NVARCHAR(45)  NOT NULL,
    DevicePort          INT           NOT NULL CONSTRAINT DF_BiometricDevices_Port DEFAULT (4370),
    DeviceSerialNumber  NVARCHAR(100) NULL,
    FirmwareVersion     NVARCHAR(100) NULL,
    Platform            NVARCHAR(100) NULL,
    IsActive            BIT           NOT NULL CONSTRAINT DF_BiometricDevices_IsActive DEFAULT (1),
    LastConnectedAt     DATETIME      NULL,
    LastSyncAt          DATETIME      NULL,
    CreatedOn           DATETIME      NOT NULL CONSTRAINT DF_BiometricDevices_CreatedOn DEFAULT (GETDATE()),
    UpdatedOn           DATETIME      NULL,
    CONSTRAINT UQ_BiometricDevices_IP_Port UNIQUE (DeviceIP, DevicePort)
  );
END;

-- 2. dbo.BiometricUsers : device user id  <->  CITN student (admin-confirmed) --
IF OBJECT_ID('dbo.BiometricUsers', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.BiometricUsers (
    Id               INT          IDENTITY(1,1) NOT NULL CONSTRAINT PK_BiometricUsers PRIMARY KEY,
    DeviceId         INT          NOT NULL CONSTRAINT FK_BiometricUsers_Device REFERENCES dbo.BiometricDevices (DeviceId),
    DeviceUserId     NVARCHAR(20) NOT NULL,
    StudentId        INT          NULL,          -- dbo.StudentRegistration.StudentId (PK), FK added below
    RegistrationNumber NVARCHAR(50) NULL,
    IsMapped         AS (CASE WHEN StudentId IS NULL THEN CONVERT(BIT, 0) ELSE CONVERT(BIT, 1) END),
    CreatedOn        DATETIME     NOT NULL CONSTRAINT DF_BiometricUsers_CreatedOn DEFAULT (GETDATE()),
    UpdatedOn        DATETIME     NULL,
    CONSTRAINT UQ_BiometricUsers_Device_User UNIQUE (DeviceId, DeviceUserId)
  );
  -- One device user per student per device (prevents two IDs mapped to the same student).
  CREATE UNIQUE INDEX UX_BiometricUsers_Device_Student
    ON dbo.BiometricUsers (DeviceId, StudentId)
    WHERE StudentId IS NOT NULL;
END;


-- 2b. FK: BiometricUsers.StudentId -> StudentRegistration.StudentId (PK, INT).
-- Idempotent. Fails loudly (and changes nothing) if an existing mapping points to a missing student.
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_BiometricUsers_Student')
  ALTER TABLE dbo.BiometricUsers WITH CHECK
    ADD CONSTRAINT FK_BiometricUsers_Student FOREIGN KEY (StudentId)
    REFERENCES dbo.StudentRegistration (StudentId);
GO

-- 3. dbo.BiometricRawLogs : every punch as received from the device ------------
IF OBJECT_ID('dbo.BiometricRawLogs', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.BiometricRawLogs (
    Id                 BIGINT       IDENTITY(1,1) NOT NULL CONSTRAINT PK_BiometricRawLogs PRIMARY KEY,
    DeviceId           INT          NOT NULL CONSTRAINT FK_BiometricRawLogs_Device REFERENCES dbo.BiometricDevices (DeviceId),
    DeviceSerialNumber NVARCHAR(100) NULL,
    DeviceUserId      NVARCHAR(20)  NOT NULL,
    PunchDateTime     DATETIME      NOT NULL,
    VerificationType  INT           NULL,
    PunchType         INT           NULL,
    RawPayload        NVARCHAR(MAX) NULL,
    CreatedOn         DATETIME      NOT NULL CONSTRAINT DF_BiometricRawLogs_CreatedOn DEFAULT (GETDATE()),
    -- Duplicate protection: the same user cannot have two punches at the same device second.
    -- Not timestamp-only: the key includes device + user.
    CONSTRAINT UQ_BiometricRawLogs_Punch UNIQUE (DeviceId, DeviceUserId, PunchDateTime)
  );
END;

-- 4. dbo.BiometricSyncLogs : one row per sync run -----------------------------
IF OBJECT_ID('dbo.BiometricSyncLogs', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.BiometricSyncLogs (
    Id               INT           IDENTITY(1,1) NOT NULL CONSTRAINT PK_BiometricSyncLogs PRIMARY KEY,
    DeviceId         INT           NOT NULL CONSTRAINT FK_BiometricSyncLogs_Device REFERENCES dbo.BiometricDevices (DeviceId),
    SyncStartedAt    DATETIME      NOT NULL CONSTRAINT DF_BiometricSyncLogs_Started DEFAULT (GETDATE()),
    SyncCompletedAt  DATETIME      NULL,
    RecordsFetched   INT           NOT NULL CONSTRAINT DF_BiometricSyncLogs_Fetched DEFAULT (0),
    RecordsInserted  INT           NOT NULL CONSTRAINT DF_BiometricSyncLogs_Inserted DEFAULT (0),
    RecordsSkipped   INT           NOT NULL CONSTRAINT DF_BiometricSyncLogs_Skipped DEFAULT (0),
    SyncStatus       NVARCHAR(20)  NOT NULL CONSTRAINT DF_BiometricSyncLogs_Status DEFAULT (N'RUNNING'), -- RUNNING | SUCCESS | PARTIAL | FAILED
    ErrorMessage     NVARCHAR(MAX) NULL
  );
END;

-- 4b. dbo.BiometricUserMapHistory : audit trail for every mapping change -------
IF OBJECT_ID('dbo.BiometricUserMapHistory', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.BiometricUserMapHistory (
    Id               BIGINT       IDENTITY(1,1) NOT NULL CONSTRAINT PK_BiometricUserMapHistory PRIMARY KEY,
    BiometricUserId  INT          NOT NULL,
    DeviceId         INT          NOT NULL CONSTRAINT FK_BiometricUserMapHistory_Device REFERENCES dbo.BiometricDevices (DeviceId),
    DeviceUserId     NVARCHAR(20) NULL,
    OldStudentId     INT          NULL,
    NewStudentId     INT          NULL,
    ChangedBy        INT          NULL,          -- admin user id
    ChangedOn        DATETIME     NOT NULL CONSTRAINT DF_BiometricUserMapHistory_ChangedOn DEFAULT (GETDATE())
  );
  CREATE INDEX IX_BiometricUserMapHistory_DeviceUser ON dbo.BiometricUserMapHistory (DeviceId, DeviceUserId, ChangedOn);
END;

-- 5. dbo.StudentAttendance : ADDITIVE ONLY (reuse of the existing table) -------
-- Existing teacher rows keep Source = NULL (treated as TEACHER).
-- Biometric rows get Source = 'BIOMETRIC' and CourseId = NULL.
IF COL_LENGTH('dbo.StudentAttendance', 'Source') IS NULL
  ALTER TABLE dbo.StudentAttendance ADD Source NVARCHAR(20) NULL;

-- Calendar-day of AttendanceDate, used for one-row-per-student-per-day biometric rows.
IF COL_LENGTH('dbo.StudentAttendance', 'AttendanceDay') IS NULL
  ALTER TABLE dbo.StudentAttendance ADD AttendanceDay AS CAST(AttendanceDate AS DATE) PERSISTED;
GO  -- new columns must exist before the index below is compiled

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_StudentAttendance_Biometric_Day'
               AND object_id = OBJECT_ID('dbo.StudentAttendance'))
  CREATE UNIQUE INDEX UX_StudentAttendance_Biometric_Day
    ON dbo.StudentAttendance (StudentId, AttendanceDay)
    WHERE Source = N'BIOMETRIC';
GO

-- =============================================================================
-- 6. dbo.BiometricDeviceJobs : queued device-user writes for new registrations --
IF OBJECT_ID('dbo.BiometricDeviceJobs', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.BiometricDeviceJobs (
    Id           INT           IDENTITY(1,1) NOT NULL CONSTRAINT PK_BiometricDeviceJobs PRIMARY KEY,
    DeviceId     INT           NOT NULL CONSTRAINT FK_BiometricDeviceJobs_Device REFERENCES dbo.BiometricDevices (DeviceId),
    StudentId    INT           NOT NULL CONSTRAINT FK_BiometricDeviceJobs_Student REFERENCES dbo.StudentRegistration (StudentId),
    Action       NVARCHAR(20)  NOT NULL CONSTRAINT DF_BiometricDeviceJobs_Action DEFAULT ('UPSERT_USER'),
    Status       NVARCHAR(20)  NOT NULL CONSTRAINT DF_BiometricDeviceJobs_Status DEFAULT ('PENDING'),
    Attempts     INT           NOT NULL CONSTRAINT DF_BiometricDeviceJobs_Attempts DEFAULT (0),
    LastError    NVARCHAR(500) NULL,
    CreatedOn    DATETIME      NOT NULL CONSTRAINT DF_BiometricDeviceJobs_CreatedOn DEFAULT (GETDATE()),
    UpdatedOn    DATETIME      NULL,
    DoneOn       DATETIME      NULL
  );
  -- One pending write per student per device (repeat registrations do not pile up).
  CREATE UNIQUE INDEX UX_BiometricDeviceJobs_Pending
    ON dbo.BiometricDeviceJobs (DeviceId, StudentId, Action) WHERE Status = 'PENDING';
END;
GO

-- VERIFY (read-only). Expect 4 rows, and Source / AttendanceDay columns.
-- =============================================================================
SELECT name FROM sys.tables WHERE name IN
  ('BiometricDevices','BiometricUsers','BiometricRawLogs','BiometricSyncLogs');
SELECT COL_LENGTH('dbo.StudentAttendance','Source') AS SourceCol,
       COL_LENGTH('dbo.StudentAttendance','AttendanceDay') AS AttendanceDayCol;

-- =============================================================================
-- ROLLBACK (MANUAL ONLY — run only if you must undo this change)
-- Drops only objects created by this script. Existing TEACHER rows are untouched
-- unless you also delete rows where Source = 'BIOMETRIC' (do that first, after
-- reviewing with:  SELECT COUNT(*) FROM dbo.StudentAttendance WHERE Source='BIOMETRIC').
--
-- DROP INDEX IF EXISTS UX_StudentAttendance_Biometric_Day ON dbo.StudentAttendance;
-- ALTER TABLE dbo.StudentAttendance DROP COLUMN AttendanceDay;
-- ALTER TABLE dbo.StudentAttendance DROP COLUMN Source;
-- DROP TABLE IF EXISTS dbo.BiometricUserMapHistory;
-- DROP TABLE IF EXISTS dbo.BiometricSyncLogs;
-- DROP TABLE IF EXISTS dbo.BiometricRawLogs;
-- ALTER TABLE dbo.BiometricUsers DROP CONSTRAINT FK_BiometricUsers_Student;
-- DROP TABLE IF EXISTS dbo.BiometricUsers;
-- DROP TABLE IF EXISTS dbo.BiometricDeviceJobs;
-- DROP TABLE IF EXISTS dbo.BiometricDevices;
-- =============================================================================
