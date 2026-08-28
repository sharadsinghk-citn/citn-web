/* ============================================================
   CITN — Production SQL Server performance validation
   ============================================================
   The application sandbox cannot run SQL Server, so real query
   timings and execution plans MUST be captured on the production
   PC. Run this file in SSMS (or sqlcmd) against the CITN database
   AFTER the app has been running for a while (so index usage
   stats are populated).

   How to run in SSMS:
     1. Open a new query window on the CITN database.
     2. Enable "Include Actual Execution Plan" (Ctrl+M).
     3. Run each section below; read the Messages tab for
        elapsed/CPU time and logical reads.

   What "good" looks like (3k students / 800 certs volume):
     - single-row indexed lookups: < 5 ms, logical reads < 10
     - dashboard aggregates:       < 50 ms
     - full student list w/ join:  < 100 ms
     - every SELECT below should show an Index Seek on the new
       indexes (NOT a Clustered Index Scan) where indicated.
   ============================================================ */

SET STATISTICS TIME ON;
SET STATISTICS IO ON;

/* ----------------------------------------------------------
   1. LOGIN — should seek IX_UserDetail_UserName_Active
---------------------------------------------------------- */
SELECT * FROM dbo.UserDetail WHERE UserName = 'admin' AND Active = 1;

/* ----------------------------------------------------------
   2. ADMIN STUDENT LIST (hottest large query)
---------------------------------------------------------- */
SELECT s.StudentId, s.StudentFirstName, s.StudentLastName,
       s.RegistrationNumber, s.ContactNo, s.Active,
       STRING_AGG(mc.CourseName, ', ') AS CourseNames
FROM dbo.StudentRegistration s
LEFT JOIN dbo.StudentCourseMap scm ON scm.StudentId = s.StudentId AND scm.Active = 1
LEFT JOIN dbo.MasterCourse mc ON mc.CourseId = scm.CourseId
GROUP BY s.StudentId, s.StudentFirstName, s.StudentLastName,
         s.RegistrationNumber, s.ContactNo, s.Active;

/* ----------------------------------------------------------
   3. STUDENT DASHBOARD QUERIES (replace 123 with a real id)
      Should seek IX_StudentCourseMap_Student_Active,
      IX_StudentCourseFees_Student_Active, IX_StudentMarksDetail_Student,
      IX_StudentAttendance_Student_Date
---------------------------------------------------------- */
DECLARE @id INT = 123;
SELECT * FROM dbo.StudentRegistration WHERE StudentId = @id AND Active = 1;
SELECT mc.* FROM dbo.MasterCourse mc
  INNER JOIN dbo.StudentCourseMap scm ON scm.CourseId = mc.CourseId
  WHERE scm.StudentId = @id AND scm.Active = 1;
SELECT * FROM dbo.StudentCourseFees WHERE StudentId = @id AND Active = 1;
SELECT * FROM dbo.StudentMarksDetail WHERE StudentId = @id;
SELECT * FROM dbo.StudentAttendance WHERE StudentId = @id;

/* ----------------------------------------------------------
   4. CERTIFICATES — list page should seek
      IX_StudentCertificate_Active_CreatedOn
---------------------------------------------------------- */
SELECT *, COUNT(*) OVER () AS TotalCount
FROM dbo.StudentCertificate
WHERE Active = 1
ORDER BY CreatedOn DESC
OFFSET 0 ROWS FETCH NEXT 20 ROWS ONLY;

SELECT * FROM dbo.StudentCertificate
WHERE UPPER(CertificateNumber) = 'CERT-2026-000001' AND Active = 1;

/* ----------------------------------------------------------
   5. ENROLLMENTS — should seek IX_CourseEnrollments_CreatedAt
---------------------------------------------------------- */
SELECT TOP 50 * FROM dbo.CourseEnrollments ORDER BY CreatedAt DESC;

/* ----------------------------------------------------------
   6. INDEX USAGE — after several days of app usage, any index
      with 0 seeks AND 0 scans but many updates is a candidate
      to DROP (it costs writes without helping reads).
---------------------------------------------------------- */
SELECT OBJECT_NAME(s.object_id)  AS TableName,
       i.name                    AS IndexName,
       s.user_seeks, s.user_scans, s.user_lookups, s.user_updates,
       s.last_user_seek, s.last_user_scan
FROM sys.dm_db_index_usage_stats s
JOIN sys.indexes i ON i.object_id = s.object_id AND i.index_id = s.index_id
WHERE s.database_id = DB_ID()
  AND i.name LIKE 'IX_%'
ORDER BY s.user_seeks + s.user_scans ASC;

/* ----------------------------------------------------------
   7. MISSING-INDEX SUGGESTIONS (take with judgment — do not
      blindly create everything listed)
---------------------------------------------------------- */
SELECT TOP 10
       mid.statement            AS TableName,
       mid.equality_columns, mid.inequality_columns, mid.included_columns,
       migs.user_seeks, migs.avg_total_user_cost, migs.avg_user_impact
FROM sys.dm_db_missing_index_details mid
JOIN sys.dm_db_missing_index_groups mig  ON mig.index_handle = mid.index_handle
JOIN sys.dm_db_missing_index_group_stats migs ON migs.group_handle = mig.index_group_handle
WHERE mid.database_id = DB_ID()
ORDER BY migs.avg_user_impact * migs.user_seeks DESC;

SET STATISTICS TIME OFF;
SET STATISTICS IO OFF;
