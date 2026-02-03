// backend/src/controllers/studentController.js
const { connectDB } = require("../config/db");


exports.getStudentProfile = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.StudentId; // now token me milega

    const result = await pool.request()
      .input("id", studentId)
      .query(`
        SELECT * FROM dbo.StudentRegistration
        WHERE StudentId = @id AND Active = 1
      `);

    if (!result.recordset.length) {
      return res.status(404).json({ message: "Student profile not found" });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
};



exports.getAssignedCourses = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.role === "student" ? req.user.StudentId : req.params.studentId;

    const result = await pool.request()
      .input("id", studentId)
      .query(`
        SELECT mc.CourseId, mc.CourseName, mc.CourseDuration, mc.CourseFees, mc.CourseDescription
        FROM dbo.MasterCourse mc
        INNER JOIN dbo.StudentCourseMap scm ON mc.CourseId = scm.CourseId
        WHERE scm.StudentId = @id AND scm.Active = 1
      `);

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
exports.getStudentCourseResources = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.StudentId;

    const result = await pool.request()
      .input("sid", studentId)
      .query(`
        SELECT 
          cr.ResourceFile,
          cr.UploadedOn,
          cr.CourseId,
          mc.CourseName
        FROM dbo.CourseResources cr
        JOIN dbo.MasterCourse mc ON mc.CourseId = cr.CourseId
        WHERE cr.CourseId IN (
          SELECT CourseId FROM dbo.StudentCourseMap 
          WHERE StudentId = @sid
        )
        ORDER BY cr.UploadedOn DESC
      `);

    res.json({
      count: result.recordset.length,
      resources: result.recordset
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


exports.getStudentStats = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.StudentId;

    // total courses
    const courses = await pool.request()
      .input("id", studentId)
      .query(`
        SELECT COUNT(*) as total
        FROM StudentCourseMap
        WHERE StudentId=@id AND Active=1
      `);

    // attendance %
    const attendance = await pool.request()
      .input("id", studentId)
      .query(`
        SELECT 
          CAST(
            (SUM(CASE WHEN Checked=1 THEN 1 ELSE 0 END) * 100.0) /
            NULLIF(COUNT(*),0)
          AS DECIMAL(5,2)) as attendance
        FROM StudentAttendance
        WHERE StudentId=@id
      `);

    // average marks
const marks = await pool.request()
  .input("id", studentId)
  .query(`
    SELECT 
      AVG(TRY_CAST(Percentage AS FLOAT)) as avgMarks
    FROM dbo.StudentMarksDetail
    WHERE StudentId = @id
  `);


    // pending fees
    const fees = await pool.request()
      .input("id", studentId)
      .query(`
        SELECT 
          SUM(sc.TotalFee) - 
          ISNULL(SUM(scf.CourseFees - ISNULL(scf.Discount,0)),0) as pending
        FROM StudentCourse sc
        LEFT JOIN StudentCourseFees scf
          ON sc.StudentId=scf.StudentId
         AND sc.CourseId=scf.CourseId
         AND scf.Active=1
        WHERE sc.StudentId=@id AND sc.Active=1
      `);

    res.json({
      totalCourses: courses.recordset[0].total || 0,
      attendancePercentage: attendance.recordset[0].attendance || 0,
      averageMarks: marks.recordset[0].avgMarks || 0,
      pendingFees: fees.recordset[0].pending || 0
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
exports.getStudentMarks = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.StudentId;

    const result = await pool.request()
      .input("id", studentId)
      .query(`

        SELECT

          smd.MarksId,
          smd.StudentId,
          smd.CourseId,
          smd.ExamId,

          mc.CourseName,
          me.ExamName,

          /* ===== OBTAINED ===== */
          smd.TheoryObtainMarks,
          smd.PracticaObtainMarks,
          smd.AssignmentObtainMarks,
          smd.VivaObtainMarks,

          /* ===== MAX (Fallback) ===== */
          ISNULL(smd.TheoryMaxMarks, me.TheoryMaxMarks)       AS TheoryMaxMarks,
          ISNULL(smd.PracticalMaxMarks, me.PracticalMaxMarks) AS PracticalMaxMarks,
          ISNULL(smd.AssignmentMaxMarks, me.AssignmentMaxMarks) AS AssignmentMaxMarks,
          ISNULL(smd.VivaMaxMarks, me.VivaMaxMarks)           AS VivaMaxMarks,

          ISNULL(
            smd.MaximumMarks,
            ISNULL(me.TheoryMaxMarks,0) +
            ISNULL(me.PracticalMaxMarks,0) +
            ISNULL(me.AssignmentMaxMarks,0) +
            ISNULL(me.VivaMaxMarks,0)
          ) AS MaximumMarks,

          /* ===== RESULT ===== */
          smd.Percentage,
          smd.Grade,

          /* ===== META ===== */
          smd.ExamDate,
          smd.CheckedBy

        FROM dbo.StudentMarksDetail smd

        INNER JOIN dbo.MasterCourse mc
          ON mc.CourseId = smd.CourseId

        INNER JOIN dbo.MasterExam me
          ON me.ExamId = smd.ExamId

        WHERE smd.StudentId = @id

        ORDER BY smd.ExamDate DESC
      `);

    res.json(result.recordset);

  } catch (err) {

    console.error("Get Student Marks Error:", err);

    res.status(500).json({
      message: "Failed to fetch marks",
      error: err.message,
    });
  }
};




exports.getStudentCourseAssignments = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.StudentId;

    const result = await pool.request()
      .input("sid", studentId)
      .query(`
        SELECT 
          ca.AssignmentFile,
          ca.UploadedOn,
          ca.CourseId,
          mc.CourseName
        FROM dbo.CourseAssignments ca
        JOIN dbo.MasterCourse mc ON mc.CourseId = ca.CourseId
        WHERE ca.CourseId IN (
          SELECT CourseId FROM dbo.StudentCourseMap 
          WHERE StudentId = @sid
        )
        ORDER BY ca.UploadedOn DESC
      `);

    res.json({
      count: result.recordset.length,
      assignments: result.recordset
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await require("../config/db").connectDB();

    // 1. Student exists?
    const check = await pool.request()
      .input("id", id)
      .query("SELECT StudentId FROM StudentRegistration WHERE StudentId=@id");

    if (!check.recordset.length) {
      return res.status(404).json({ message: "Student not found" });
    }

    // 2. Soft delete student
    await pool.request()
      .input("id", id)
      .query(`
        UPDATE StudentRegistration
        SET Active = 0
        WHERE StudentId = @id
      `);

    // 3. Disable course mappings
    await pool.request()
      .input("id", id)
      .query(`
        UPDATE StudentCourseMap
        SET Active = 0
        WHERE StudentId = @id
      `);

    // 4. Disable login
    await pool.request()
      .input("id", id)
      .query(`
        UPDATE UserDetail
        SET Active = 0
        WHERE StudentId = @id
      `);

    res.json({ message: "Student deleted successfully" });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
