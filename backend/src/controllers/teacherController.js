// backend/src/controllers/teacherController.js
const path = require("path");
const fs = require("fs");
const { connectDB } = require("../config/db");
const sql = require("mssql"); // 👈 ADD THIS

// folders for course resources / assignments
const courseResDir = path.join(__dirname, "../uploads/course-resources");
const assignmentDir = path.join(__dirname, "../uploads/assignments");

if (!fs.existsSync(courseResDir)) fs.mkdirSync(courseResDir, { recursive: true });
if (!fs.existsSync(assignmentDir)) fs.mkdirSync(assignmentDir, { recursive: true });


// Fetch attendance history for a student & course
exports.getAttendanceHistory = async (req, res) => {
  try {
    const { studentId, courseId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .query(`
        SELECT AttendanceId, AttendanceDate, Checked, CheckInTime, CheckOutTime
        FROM dbo.StudentAttendance
        WHERE StudentId = @StudentId AND CourseId = @CourseId
        ORDER BY AttendanceDate DESC
      `);

    res.json({ records: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// Fetch exams for a course (Teacher)
exports.getExamsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("cid", sql.Int, Number(courseId)) // ✅ FIX
      .query(`
        SELECT
          ExamId,
          ExamName,
          TheoryMaxMarks,
          PracticalMaxMarks,
          AssignmentMaxMarks,
          VivaMaxMarks
        FROM dbo.MasterExam
        WHERE CourseId = @cid
        ORDER BY ExamName
      `);

    res.json({
      count: result.recordset.length,
      exams: result.recordset,
    });
  } catch (err) {
    console.error("Get exams error:", err);
    res.status(500).json({ message: err.message });
  }
};



// Fetch teacher profile after login
exports.getTeacherProfile = async (req, res) => {
  try {
    const pool = await connectDB();
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId; // JWT se aayegi

    if (teacherId) {
      const result = await pool.request()
        .input("id", teacherId)
        .query("SELECT * FROM dbo.EmployeeRegistration WHERE EmployeeId = @id");

      if (result.recordset.length) {
        return res.json(result.recordset[0]);
      }
    }

    if (isAdmin) {
      return res.json({
        EmployeeId: req.user?.EmployeeId || null,
        EmployeeName: req.user?.UserName || "Admin",
        Role: "admin",
      });
    }

    return res.status(404).json({ message: "Teacher not found" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};



// Update attendance for student
exports.markAttendance = async (req, res) => {
  try {
    const { studentId, courseId } = req.params;
    const { checked, checkIn, checkOut } = req.body;

    const pool = await connectDB();
    await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .input("Checked", checked)
      .input("CheckInTime", checkIn)
      .input("CheckOutTime", checkOut)
      .query("INSERT INTO dbo.StudentAttendance (StudentId, CourseId, AttendanceDate, Checked, CheckInTime, CheckOutTime, CreatedOn) VALUES (@StudentId, @CourseId, GETDATE(), @Checked, @CheckInTime, @CheckOutTime, GETDATE())");

    res.json({ message: "Attendance marked successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Update marks
exports.updateMarks = async (req, res) => {
  try {
    const { studentId, courseId, examId } = req.params;
    const { theory, practical, assignment, viva, percentage, grade } = req.body;

    const pool = await connectDB();
    await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .input("ExamId", examId)
      .input("Theory", theory || 0)
      .input("Practical", practical || 0)
      .input("Assignment", assignment || 0)
      .input("Viva", viva || 0)
      .input("Percentage", percentage || "0")
      .input("Grade", grade || null)
      .query("INSERT INTO dbo.StudentMarksDetail (StudentId, CourseId, ExamId, TheoryObtainMarks, PracticaObtainMarks, AssignmentObtainMarks, VivaObtainMarks, Percentage, Grade, CreatedOn) VALUES (@StudentId, @CourseId, @ExamId, @Theory, @Practical, @Assignment, @Viva, @Percentage, @Grade, GETDATE())");

    res.json({ message: "Marks updated successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// Fetch all course resources
exports.getCourseResources = async (req, res) => {
  try {
    const { courseId } = req.params;
    const pool = await connectDB();
    const result = await pool.request()
      .input("id", courseId)
      .query("SELECT * FROM dbo.CourseResources WHERE CourseId=@id AND Active=1");

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ================= UPSERT MARKS (WITH MASTER EXAM MAX MARKS) =================
exports.upsertMarks = async (req, res) => {
  try {
    const { studentId, courseId, examId } = req.params;

    /* ================= GET INPUT ================= */

    let {
      theory = 0,
      practical = 0,
      assignment = 0,
      viva = 0,
    } = req.body;

    theory = Number(theory) || 0;
    practical = Number(practical) || 0;
    assignment = Number(assignment) || 0;
    viva = Number(viva) || 0;

    if (theory < 0 || practical < 0 || assignment < 0 || viva < 0) {
      return res.status(400).json({
        message: "Marks cannot be negative",
      });
    }

    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId || null;
    const actorId = teacherId || req.user?.UserId || 1;

    const pool = await connectDB();

    /* ================= FETCH CHECKED BY (TEACHER OR ADMIN) ================= */

    let checkedBy = null;

    if (teacherId) {
      const teacherRes = await pool.request()
        .input("eid", teacherId)
        .query(`
          SELECT EmployeeName
          FROM dbo.EmployeeRegistration
          WHERE EmployeeId = @eid
        `);

      if (teacherRes.recordset.length) {
        checkedBy = teacherRes.recordset[0].EmployeeName;
      }
    }

    if (!checkedBy) {
      if (isAdmin) {
        checkedBy = req.user?.UserName || "Admin";
      } else {
        return res.status(404).json({
          message: "Teacher not found"
        });
      }
    }

    // For teachers (non-admin), verify course assignment if FacultyCourseMap exists
    if (!isAdmin && teacherId) {
      const assignedCheck = await pool.request()
        .input("tid", teacherId)
        .input("cid", courseId)
        .query(`
          SELECT 1
          FROM dbo.FacultyCourseMap
          WHERE EmployeeId = @tid AND CourseId = @cid AND Active = 1
        `);

      if (!assignedCheck.recordset.length) {
        return res.status(403).json({
          message: "You do not have this course assigned"
        });
      }
    }

    /* ================= FETCH MASTER EXAM (NO ACTIVE FILTER) ================= */

    const examRes = await pool.request()
      .input("ExamId", examId)
      .query(`
        SELECT
          TheoryMaxMarks,
          PracticalMaxMarks,
          AssignmentMaxMarks,
          VivaMaxMarks,
          CourseId
        FROM dbo.MasterExam
        WHERE ExamId = @ExamId
      `);

    if (!examRes.recordset.length) {
      return res.status(404).json({
        message: "Master exam not found"
      });
    }

    const exam = examRes.recordset[0];

    /* ================= MAX MARKS ================= */

    const theoryMax     = Number(exam.TheoryMaxMarks) || 0;
    const practicalMax  = Number(exam.PracticalMaxMarks) || 0;
    const assignmentMax = Number(exam.AssignmentMaxMarks) || 0;
    const vivaMax       = Number(exam.VivaMaxMarks) || 0;

    const maximumMarks =
      theoryMax +
      practicalMax +
      assignmentMax +
      vivaMax;

    if (maximumMarks <= 0) {
      return res.status(400).json({
        message: "Maximum marks not configured in MasterExam"
      });
    }

    /* ================= VALIDATE ================= */

    if (
      theory > theoryMax ||
      practical > practicalMax ||
      assignment > assignmentMax ||
      viva > vivaMax
    ) {
      return res.status(400).json({
        message: "Obtained marks cannot exceed maximum marks"
      });
    }

    /* ================= CALCULATE ================= */

    const obtained =
      theory +
      practical +
      assignment +
      viva;

    const percentage =
      (obtained * 100) / maximumMarks;

    const percentageStr =
      percentage.toFixed(2);

    /* ================= FIND GRADE (NO ACTIVE FILTER) ================= */

    let gradeName = null;

    // Course specific grade
    const gradeRes = await pool.request()
      .input("CourseId", exam.CourseId || courseId)
      .input("Perc", percentage)
      .query(`
        SELECT TOP 1 GradeName
        FROM dbo.MasterGrade
        WHERE
          (CourseId = @CourseId OR CourseId IS NULL)
          AND @Perc BETWEEN GradeFrom AND GradeTo
        ORDER BY GradeFrom DESC
      `);

    if (gradeRes.recordset.length) {
      gradeName = gradeRes.recordset[0].GradeName;
    }

    /* ================= UPSERT ================= */

    await pool.request()

      // Keys
      .input("StudentId", studentId)
      .input("CourseId", exam.CourseId || courseId)
      .input("ExamId", examId)

      // Obtained
      .input("Theory", theory)
      .input("Practical", practical)
      .input("Assignment", assignment)
      .input("Viva", viva)

      // Max
      .input("TheoryMax", theoryMax)
      .input("PracticalMax", practicalMax)
      .input("AssignmentMax", assignmentMax)
      .input("VivaMax", vivaMax)
      .input("MaxTotal", maximumMarks)

      // Result
      .input("Percentage", percentageStr)
      .input("Grade", gradeName)

      // Meta
      .input("CheckedBy", checkedBy)
      .input("TeacherId", actorId)

      .query(`

        DECLARE @Now DATETIME = GETDATE();

        IF EXISTS (
          SELECT 1
          FROM dbo.StudentMarksDetail
          WHERE
            StudentId=@StudentId
            AND CourseId=@CourseId
            AND ExamId=@ExamId
        )

        BEGIN

          UPDATE dbo.StudentMarksDetail
          SET

            -- Obtained
            TheoryObtainMarks     = @Theory,
            PracticaObtainMarks   = @Practical,
            AssignmentObtainMarks = @Assignment,
            VivaObtainMarks       = @Viva,

            -- Max
            TheoryMaxMarks     = @TheoryMax,
            PracticalMaxMarks  = @PracticalMax,
            AssignmentMaxMarks = @AssignmentMax,
            VivaMaxMarks       = @VivaMax,
            MaximumMarks       = @MaxTotal,

            -- Result
            Percentage = @Percentage,
            Grade      = @Grade,

            -- Meta
            CheckedBy  = @CheckedBy,
            ExamDate   = @Now,
            UpdatedBy = @TeacherId,
            UpdatedOn = @Now

          WHERE
            StudentId=@StudentId
            AND CourseId=@CourseId
            AND ExamId=@ExamId;

        END

        ELSE
        BEGIN

          INSERT INTO dbo.StudentMarksDetail (

            StudentId,
            CourseId,
            ExamId,

            TheoryObtainMarks,
            PracticaObtainMarks,
            AssignmentObtainMarks,
            VivaObtainMarks,

            TheoryMaxMarks,
            PracticalMaxMarks,
            AssignmentMaxMarks,
            VivaMaxMarks,
            MaximumMarks,

            Percentage,
            Grade,

            CheckedBy,
            ExamDate,

            CreatedBy,
            CreatedOn,
            Active

          )
          VALUES (

            @StudentId,
            @CourseId,
            @ExamId,

            @Theory,
            @Practical,
            @Assignment,
            @Viva,

            @TheoryMax,
            @PracticalMax,
            @AssignmentMax,
            @VivaMax,
            @MaxTotal,

            @Percentage,
            @Grade,

            @CheckedBy,
            @Now,

            @TeacherId,
            @Now,
            1

          );

        END
      `);

    /* ================= RESPONSE ================= */

    return res.json({
      success: true,
      message: "Marks saved successfully",
      obtained,
      maximumMarks,
      percentage: percentageStr,
      grade: gradeName,
      checkedBy,
    });

  } catch (err) {

    console.error("Upsert Marks Error:", err);

    res.status(500).json({
      success: false,
      message: "Failed to save marks",
      error: err.message,
    });
  }
};

// ================= GET ALL MARKS (TEACHER / ADMIN) =================
exports.getAllMarks = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const pool = await connectDB();

    if (isAdmin) {
      const result = await pool.request().query(`
        SELECT
          smd.MarksId,
          smd.StudentId,
          smd.CourseId,
          smd.ExamId,

          CONCAT(s.StudentFirstName,' ',ISNULL(s.StudentLastName,'')) AS StudentName,
          s.RegistrationNumber,
          mc.CourseName,
          me.ExamName,

          smd.TheoryObtainMarks,
          smd.PracticaObtainMarks,
          smd.AssignmentObtainMarks,
          smd.VivaObtainMarks,

          ISNULL(smd.TheoryMaxMarks, me.TheoryMaxMarks) AS TheoryMaxMarks,
          ISNULL(smd.PracticalMaxMarks, me.PracticalMaxMarks) AS PracticalMaxMarks,
          ISNULL(smd.AssignmentMaxMarks, me.AssignmentMaxMarks) AS AssignmentMaxMarks,
          ISNULL(smd.VivaMaxMarks, me.VivaMaxMarks) AS VivaMaxMarks,
          ISNULL(
            smd.MaximumMarks,
            ISNULL(me.TheoryMaxMarks, 0) +
            ISNULL(me.PracticalMaxMarks, 0) +
            ISNULL(me.AssignmentMaxMarks, 0) +
            ISNULL(me.VivaMaxMarks, 0)
          ) AS MaximumMarks,

          TRY_CAST(smd.Percentage AS FLOAT) AS Percentage,
          smd.Grade,
          smd.ExamDate,
          smd.CheckedBy

        FROM dbo.StudentMarksDetail smd

        JOIN dbo.StudentRegistration s 
          ON s.StudentId = smd.StudentId

        JOIN dbo.MasterCourse mc 
          ON mc.CourseId = smd.CourseId

        JOIN dbo.MasterExam me 
          ON me.ExamId = smd.ExamId

        ORDER BY smd.ExamDate DESC, smd.MarksId DESC
      `);

      return res.json(result.recordset);
    }

    const result = await pool.request()
      .input("tid", teacherId)
      .query(`
        SELECT
          smd.MarksId,
          smd.StudentId,
          smd.CourseId,
          smd.ExamId,

          CONCAT(s.StudentFirstName,' ',ISNULL(s.StudentLastName,'')) AS StudentName,
          s.RegistrationNumber,
          mc.CourseName,
          me.ExamName,

          smd.TheoryObtainMarks,
          smd.PracticaObtainMarks,
          smd.AssignmentObtainMarks,
          smd.VivaObtainMarks,

          ISNULL(smd.TheoryMaxMarks, me.TheoryMaxMarks) AS TheoryMaxMarks,
          ISNULL(smd.PracticalMaxMarks, me.PracticalMaxMarks) AS PracticalMaxMarks,
          ISNULL(smd.AssignmentMaxMarks, me.AssignmentMaxMarks) AS AssignmentMaxMarks,
          ISNULL(smd.VivaMaxMarks, me.VivaMaxMarks) AS VivaMaxMarks,
          ISNULL(
            smd.MaximumMarks,
            ISNULL(me.TheoryMaxMarks, 0) +
            ISNULL(me.PracticalMaxMarks, 0) +
            ISNULL(me.AssignmentMaxMarks, 0) +
            ISNULL(me.VivaMaxMarks, 0)
          ) AS MaximumMarks,

          TRY_CAST(smd.Percentage AS FLOAT) AS Percentage,
          smd.Grade,
          smd.ExamDate,
          smd.CheckedBy

        FROM dbo.StudentMarksDetail smd

        JOIN dbo.StudentRegistration s 
          ON s.StudentId = smd.StudentId

        JOIN dbo.MasterCourse mc 
          ON mc.CourseId = smd.CourseId

        JOIN dbo.MasterExam me 
          ON me.ExamId = smd.ExamId

        JOIN dbo.FacultyCourseMap fcm
          ON fcm.CourseId = smd.CourseId

        WHERE fcm.EmployeeId = @tid

        ORDER BY smd.ExamDate DESC, smd.MarksId DESC
      `);

    res.json(result.recordset);

  } catch (err) {
    console.error("Get All Marks Error:", err);

    res.status(500).json({
      message: "Failed to fetch marks",
      error: err.message
    });
  }
};


// Delete marks entry (Admin or assigned Teacher)
exports.deleteMarks = async (req, res) => {
  try {
    const { marksId } = req.params;
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const pool = await connectDB();

    const markRes = await pool.request()
      .input("id", marksId)
      .query(`
        SELECT MarksId, CourseId
        FROM dbo.StudentMarksDetail
        WHERE MarksId = @id
      `);

    if (!markRes.recordset.length) {
      return res.status(404).json({ message: "Marks record not found" });
    }

    if (!isAdmin) {
      const courseId = markRes.recordset[0].CourseId;
      const allowed = await pool.request()
        .input("tid", teacherId)
        .input("cid", courseId)
        .query(`
          SELECT 1
          FROM dbo.FacultyCourseMap
          WHERE EmployeeId = @tid AND CourseId = @cid AND Active = 1
        `);

      if (!allowed.recordset.length) {
        return res.status(403).json({ message: "Course not assigned to you" });
      }
    }

    await pool.request()
      .input("id", marksId)
      .query(`
        DELETE FROM dbo.StudentMarksDetail
        WHERE MarksId = @id
      `);

    res.json({ success: true, message: "Marks deleted successfully" });
  } catch (err) {
    console.error("Delete Marks Error:", err);
    res.status(500).json({ message: "Failed to delete marks", error: err.message });
  }
};


// Fetch existing marks (Teacher / Admin)
exports.getStudentMarks = async (req, res) => {
  try {
    const { studentId, courseId, examId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .input("ExamId", examId)
      .query(`
        SELECT TOP 1
          MarksId,
          TheoryObtainMarks,
          PracticaObtainMarks,
          AssignmentObtainMarks,
          VivaObtainMarks,
          Percentage,
          Grade,
          CheckedBy,
          ExamDate
        FROM dbo.StudentMarksDetail
        WHERE
          StudentId = @StudentId
          AND CourseId = @CourseId
          AND ExamId = @ExamId
        ORDER BY CreatedOn DESC
      `);

    if (!result.recordset.length) {
      return res.json({ exists: false });
    }

    res.json({
      exists: true,
      marks: result.recordset[0],
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};



exports.editAttendance = async (req, res) => {
  try {
    const { attendanceId } = req.params;
    const { checked, checkIn, checkOut } = req.body;
    const pool = await connectDB();

    await pool.request()
      .input("AttendanceId", attendanceId)
      .input("Checked", checked)
      .input("CheckInTime", checkIn)
      .input("CheckOutTime", checkOut)
      .query(`
        UPDATE dbo.StudentAttendance
        SET Checked=@Checked, CheckInTime=@CheckInTime, CheckOutTime=@CheckOutTime, UpdatedOn=GETDATE()
        WHERE AttendanceId=@AttendanceId;
      `);

    res.json({ message: "Attendance updated successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getEnrolledStudentsForMyCourse = async (req, res) => {
  try {
    const pool = await connectDB();
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;

    if (isAdmin) {
      const result = await pool.request().query(`
        SELECT DISTINCT
          s.StudentId,
          s.StudentFirstName,
          s.StudentLastName,
          s.RegistrationNumber,
          s.Active
        FROM dbo.StudentRegistration s
        WHERE s.Active = 1
        ORDER BY s.StudentId DESC;
      `);

      return res.json({ count: result.recordset.length, students: result.recordset });
    }

    const result = await pool.request()
      .input("tid", teacherId)
      .query(`
        SELECT s.StudentId, s.StudentFirstName, s.StudentLastName, s.RegistrationNumber, scm.AssignedOn, scm.Active
        FROM dbo.StudentRegistration s
        JOIN dbo.StudentCourseMap scm ON scm.StudentId = s.StudentId
        JOIN dbo.FacultyCourseMap fcm ON fcm.CourseId = scm.CourseId
        WHERE fcm.EmployeeId = @tid AND scm.Active = 1 AND fcm.Active = 1;
      `);

    res.json({ count: result.recordset.length, students: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Fetch teacher assigned courses (or all active courses for admin)
exports.getAssignedCourses = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const pool = await connectDB();

    if (isAdmin) {
      const result = await pool.request().query(`
        SELECT mc.CourseId, mc.CourseName
        FROM dbo.MasterCourse mc
        WHERE mc.Active = 1
        ORDER BY mc.CourseName
      `);

      return res.json({ count: result.recordset.length, courses: result.recordset });
    }

    const result = await pool.request()
      .input("id", teacherId)
      .query(`
        SELECT mc.CourseId, mc.CourseName
        FROM dbo.MasterCourse mc
        WHERE mc.CourseId IN (
            SELECT CourseId FROM dbo.FacultyCourseMap 
            WHERE EmployeeId = @id AND Active = 1
        )
      `);

    res.json({ count: result.recordset.length, courses: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Teacher ke enrolled courses ke resources (or all for admin)
exports.getMyCourseResources = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const pool = await connectDB();

    if (isAdmin) {
      const result = await pool.request().query(`
        SELECT cr.ResourceId, cr.CourseId, cr.ResourceFile, cr.UploadedOn, mc.CourseName
        FROM dbo.CourseResources cr
        JOIN dbo.MasterCourse mc ON mc.CourseId = cr.CourseId
        WHERE cr.Active = 1
        ORDER BY cr.UploadedOn DESC
      `);

      return res.json({ count: result.recordset.length, resources: result.recordset });
    }

    const result = await pool.request()
      .input("tid", teacherId)
      .query(`
        SELECT cr.ResourceId, cr.CourseId, cr.ResourceFile, cr.UploadedOn, mc.CourseName
        FROM dbo.CourseResources cr
        JOIN dbo.MasterCourse mc ON mc.CourseId = cr.CourseId
        WHERE cr.CourseId IN (
            SELECT CourseId FROM dbo.FacultyCourseMap 
            WHERE EmployeeId = @tid AND Active = 1
        )
        ORDER BY cr.UploadedOn DESC
      `);

    res.json({ count: result.recordset.length, resources: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Teacher ke enrolled courses ke assignments (or all for admin)
exports.getMyCourseAssignments = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const pool = await connectDB();

    if (isAdmin) {
      const result = await pool.request().query(`
        SELECT ca.AssignmentId, ca.CourseId, ca.AssignmentFile, ca.UploadedOn, mc.CourseName
        FROM dbo.CourseAssignments ca
        JOIN dbo.MasterCourse mc ON mc.CourseId = ca.CourseId
        WHERE ca.Active = 1
        ORDER BY ca.UploadedOn DESC
      `);

      return res.json({ count: result.recordset.length, assignments: result.recordset });
    }

    const result = await pool.request()
      .input("tid", teacherId)
      .query(`
        SELECT ca.AssignmentId, ca.CourseId, ca.AssignmentFile, ca.UploadedOn, mc.CourseName
        FROM dbo.CourseAssignments ca
        JOIN dbo.MasterCourse mc ON mc.CourseId = ca.CourseId
        WHERE ca.CourseId IN (
            SELECT CourseId FROM dbo.FacultyCourseMap 
            WHERE EmployeeId = @tid AND Active = 1
        )
        ORDER BY ca.UploadedOn DESC
      `);

    res.json({ count: result.recordset.length, assignments: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Upload resource for course (Teacher or Admin)
exports.uploadCourseResource = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const { courseId } = req.params;
    if (!req.file) return res.status(400).json({ message: "No resource file uploaded" });

    const pool = await connectDB();

    // check if teacher has this course assigned (admin bypasses)
    if (!isAdmin) {
      const allowed = await pool.request()
        .input("tid", teacherId)
        .input("cid", courseId)
        .query("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId=@tid AND CourseId=@cid AND Active=1");

      if (!allowed.recordset.length) {
        return res.status(403).json({ message: "You do not have this course assigned" });
      }
    }

    const fileName = `resource_${courseId}_${Date.now()}${path.extname(req.file.originalname)}`;
    fs.writeFileSync(path.join(courseResDir, fileName), req.file.buffer);

    await pool.request()
      .input("cid", courseId)
      .input("file", fileName)
      .query("INSERT INTO dbo.CourseResources (CourseId, ResourceFile, UploadedOn, Active) VALUES (@cid, @file, GETDATE(), 1)");

    res.json({ message: "Resource uploaded", fileName });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Upload assignment for course (Teacher or Admin)
exports.uploadAssignment = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const { courseId } = req.params;
    if (!req.file) return res.status(400).json({ message: "No assignment file uploaded" });

    const pool = await connectDB();

    if (!isAdmin) {
      const allowed = await pool.request()
        .input("tid", teacherId)
        .input("cid", courseId)
        .query("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId=@tid AND CourseId=@cid AND Active=1");

      if (!allowed.recordset.length) {
        return res.status(403).json({ message: "You do not have this course assigned" });
      }
    }

    const fileName = `assignment_${courseId}_${Date.now()}${path.extname(req.file.originalname)}`;
    fs.writeFileSync(path.join(assignmentDir, fileName), req.file.buffer);

    await pool.request()
      .input("cid", courseId)
      .input("file", fileName)
      .query("INSERT INTO dbo.CourseAssignments (CourseId, AssignmentFile, UploadedOn, Active) VALUES (@cid, @file, GETDATE(), 1)");

    res.json({ message: "Assignment uploaded", fileName });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Update/Delete resource or assignment for course
exports.updateCourseResource = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const { resourceId, courseId } = req.body;
    const pool = await connectDB();

    if (!isAdmin) {
      const allowed = await pool.request()
        .input("tid", teacherId)
        .input("cid", courseId)
        .query("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId=@tid AND CourseId=@cid AND Active=1");

      if (!allowed.recordset.length) {
        return res.status(403).json({ message: "Course not assigned to you" });
      }
    }

    await pool.request()
      .input("file", req.body.ResourceFile)
      .input("id", resourceId)
      .query("UPDATE dbo.CourseResources SET ResourceFile=@file, UploadedOn=GETDATE() WHERE ResourceId=@id");

    res.json({ message: "Resource updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteCourseResource = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    if (!isAdmin && !teacherId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { resourceId, courseId } = req.params;
    const pool = await connectDB();

    /* 1️⃣ Check teacher-course mapping */
    if (!isAdmin) {
      const allowed = await pool.request()
        .input("tid", teacherId)
        .input("cid", courseId)
        .query(`
          SELECT 1 
          FROM dbo.FacultyCourseMap 
          WHERE EmployeeId=@tid 
            AND CourseId=@cid 
            AND Active=1
        `);

      if (!allowed.recordset.length) {
        return res.status(403).json({ message: "Course not assigned to you" });
      }
    }

    /* 2️⃣ Get resource file name BEFORE delete */
    const resourceResult = await pool.request()
      .input("id", resourceId)
      .query(`
        SELECT ResourceFile 
        FROM dbo.CourseResources 
        WHERE ResourceId=@id
      `);

    if (!resourceResult.recordset.length) {
      return res.status(404).json({ message: "Resource not found" });
    }

    const fileName = resourceResult.recordset[0].ResourceFile;
    const filePath = path.join(courseResDir, fileName);

    /* 3️⃣ Hard delete from DB */
    await pool.request()
      .input("id", resourceId)
      .query(`
        DELETE FROM dbo.CourseResources 
        WHERE ResourceId=@id
      `);

    /* 4️⃣ Delete file from disk */
    if (fileName && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.json({ message: "Resource deleted permanently" });

  } catch (err) {
    console.error("DELETE RESOURCE ERROR:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
};



exports.deleteCourseAssignment = async (req, res) => {
  try {
    const isAdmin = req.user?.UserTypeId === 1 || req.user?.role === "admin";
    const teacherId = req.user?.EmployeeId;
    const { assignmentId, courseId } = req.body;
    const pool = await connectDB();

    if (!isAdmin) {
      const allowed = await pool.request()
        .input("tid", teacherId)
        .input("cid", courseId)
        .query("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId=@tid AND CourseId=@cid AND Active=1");

      if (!allowed.recordset.length) {
        return res.status(403).json({ message: "Course not assigned to you" });
      }
    }

    await pool.request()
      .input("id", assignmentId)
      .query("UPDATE dbo.CourseAssignments SET Active=0 WHERE AssignmentId=@id");

    res.json({ message: "Assignment deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};