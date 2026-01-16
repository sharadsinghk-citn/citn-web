// backend/src/routes/studentRoutes.js
const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const admin = require("../controllers/adminController");
const student = require("../controllers/studentController");
const fees = require("../controllers/feescontroller");
const multer = require("multer");
const { connectDB } = require("../config/db");

const upload = multer();
const router = express.Router();

/* ======================================================
   GLOBAL MIDDLEWARE
====================================================== */
router.use(auth);

/* ======================================================
   STUDENT SELF ROUTES (STATIC /my/* — MUST BE FIRST)
====================================================== */

// 🔐 Student profile (self)
router.get(
  "/my/profile",
  roleCheck("student", "admin", "teacher"),
  student.getStudentProfile
);

// 📘 Student enrolled courses (self)
router.get(
  "/my/courses",
  roleCheck("student", "admin", "teacher"),
  student.getAssignedCourses
);

// 📊 Student dashboard stats
router.get(
  "/my/stats",
  roleCheck("student"),
  student.getStudentStats
);

// 📝 Student marks (self) — SAFE ROUTE
router.get(
  "/my/marks",
  roleCheck("student"),
  async (req, res) => {
    try {
      const pool = await connectDB();
      const studentId = req.user.StudentId;

      const result = await pool.request()
        .input("id", studentId)
        .query(`
          SELECT 
            smd.MarksId,
            smd.ExamId,
            me.ExamName,
            smd.CourseId,
            mc.CourseName,
            smd.TheoryObtainMarks,
            smd.PracticaObtainMarks,
            smd.AssignmentObtainMarks,
            smd.VivaObtainMarks,
            TRY_CAST(smd.Percentage AS FLOAT) AS Percentage,
            smd.Grade,
            smd.ExamDate,
            smd.CheckedBy
          FROM dbo.StudentMarksDetail smd
          LEFT JOIN dbo.MasterExam me ON me.ExamId = smd.ExamId
          LEFT JOIN dbo.MasterCourse mc ON mc.CourseId = smd.CourseId
          WHERE smd.StudentId = @id
          ORDER BY smd.ExamDate DESC
        `);

      res.json(result.recordset);
    } catch (err) {
      res.status(500).json({
        message: "Failed to fetch student marks",
        error: err.message
      });
    }
  }
);

/* ======================================================
   STUDENT COURSE PREVIEW ROUTES (SELF)
====================================================== */

// 📂 Course resources (preview)
router.get(
  "/courses/resources",
  roleCheck("student"),
  student.getStudentCourseResources
);

// 🧾 Course assignments (preview)
router.get(
  "/courses/assignments",
  roleCheck("student"),
  student.getStudentCourseAssignments
);

/* ======================================================
   STUDENT FEES (SELF)
====================================================== */

router.get(
  "/fees/summary/me",
  roleCheck("student"),
  (req, res) => {
    req.params.id = req.user.StudentId;
    fees.getInstallmentSummary(req, res);
  }
);

router.get(
  "/fees/installments/me",
  roleCheck("student"),
  (req, res) => {
    req.params.id = req.user.StudentId;
    fees.getInstallmentHistory(req, res);
  }
);

/* ======================================================
   ADMIN / TEACHER ACCESS ROUTES
====================================================== */

// 👩‍🏫 View any student's courses
router.get(
  "/courses/:studentId",
  roleCheck("admin", "teacher"),
  student.getAssignedCourses
);

// ➕ Admin add student
router.post(
  "/add",
  roleCheck("admin"),
  upload.fields([
    { name: "profile", maxCount: 1 },
    { name: "document", maxCount: 1 }
  ]),
  admin.addStudent
);

// ✏️ Admin update student
router.put(
  "/update/:id",
  roleCheck("admin"),
  upload.fields([
    { name: "profile", maxCount: 1 },
    { name: "document", maxCount: 1 }
  ]),
  admin.updateStudent
);

// 🗑️ Admin delete student file
router.delete(
  "/:id/file",
  roleCheck("admin"),
  admin.deleteStudentFile
);

/* ======================================================
   DYNAMIC STUDENT ACADEMIC ROUTES (KEEP AFTER /my)
====================================================== */

// 📅 Attendance (student/admin/teacher)
router.get(
  "/:id/attendance",
  roleCheck("student", "admin", "teacher"),
  async (req, res) => {
    try {
      const pool = await connectDB();
      const { id } = req.params;

      const result = await pool.request()
        .input("id", id)
        .query(`
          SELECT 
            sa.AttendanceId,
            sa.AttendanceDate,
            sa.CourseId,
            mc.CourseName,
            sa.Checked,
            sa.CheckInTime,
            sa.CheckOutTime
          FROM dbo.StudentAttendance sa
          LEFT JOIN dbo.MasterCourse mc ON mc.CourseId = sa.CourseId
          WHERE sa.StudentId = @id
          ORDER BY sa.AttendanceDate DESC
        `);

      res.json(result.recordset);
    } catch (err) {
      res.status(500).json({
        message: "Failed to fetch attendance",
        error: err.message
      });
    }
  }
);

// 📝 Marks (admin / teacher / student viewing another student)
router.get(
  "/:id/marks",
  roleCheck("student", "admin", "teacher"),
  async (req, res) => {
    try {
      const pool = await connectDB();
      const { id } = req.params;

      const result = await pool.request()
        .input("id", id)
        .query(`
          SELECT 
            smd.MarksId,
            smd.ExamId,
            me.ExamName,
            smd.CourseId,
            mc.CourseName,
            smd.TheoryObtainMarks,
            smd.PracticaObtainMarks,
            smd.AssignmentObtainMarks,
            smd.VivaObtainMarks,
            TRY_CAST(smd.Percentage AS FLOAT) AS Percentage,
            smd.Grade,
            smd.ExamDate,
            smd.CheckedBy
          FROM dbo.StudentMarksDetail smd
          LEFT JOIN dbo.MasterExam me ON me.ExamId = smd.ExamId
          LEFT JOIN dbo.MasterCourse mc ON mc.CourseId = smd.CourseId
          WHERE smd.StudentId = @id
          ORDER BY smd.ExamDate DESC
        `);

      res.json(result.recordset);
    } catch (err) {
      res.status(500).json({
        message: "Failed to fetch marks",
        error: err.message
      });
    }
  }
);

/* ======================================================
   STUDENT FILES & PROFILE (KEEP LAST)
====================================================== */

// 🖼️ Student photo
router.get("/:id/photo", admin.getStudentPhoto);

// 📄 Student document
router.get("/:id/document", admin.getStudentDocument);

// 👤 Full student profile
router.get(
  "/:id",
  roleCheck("student", "admin", "teacher"),
  async (req, res) => {
    const pool = await connectDB();
    const result = await pool.request()
      .input("id", req.params.id)
      .query("SELECT * FROM dbo.StudentRegistration WHERE StudentId=@id");

    if (!result.recordset.length) {
      return res.status(404).json({ message: "Student not found" });
    }

    res.json(result.recordset[0]);
  }
);

// ❌ Admin soft delete student
router.delete(
  "/:id",
  roleCheck("admin"),
  student.deleteStudent
);

module.exports = router;
