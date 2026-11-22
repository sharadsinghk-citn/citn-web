const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const admin = require("../controllers/adminController");
const teacher = require("../controllers/teacherController");
const router = express.Router();
const multer = require("multer");
const report = require("../controllers/report");
const upload = multer({ storage: multer.memoryStorage() });

const uploadEmployeeFiles = multer({
  storage: multer.memoryStorage(),
});
// Protect all routes
router.use(auth);

router.get("/dashboard/stats", roleCheck("admin"), admin.getEnhancedDashboardStats);

// Users management
router.get("/users", roleCheck("admin"), admin.getAllUsers);
router.post("/users", roleCheck("admin"), admin.createUser);
router.put("/users/soft-delete/:id", roleCheck("admin"), admin.softDeleteUser);
router.put("/users/activate/:id", roleCheck("admin"), admin.activateUser);
router.delete("/users/hard-delete/:id", roleCheck("admin"), admin.hardDeleteUser);



// Generic table CRUD (Admin only)
router.get("/table/:table", roleCheck("admin"), admin.getTableData);
router.post("/table/:table", roleCheck("admin"), admin.insertIntoTable);
router.put("/table/:table/pk/:pk/id/:id", roleCheck("admin"), admin.updateTableData);
router.delete("/table/:table/pk/:pk/id/:id", roleCheck("admin"), admin.deleteTableData);

// Course CRUD
router.get("/courses", roleCheck("admin"), admin.getCourses);
router.post(
  "/courses",
  roleCheck("admin"),
  upload.single("poster"), // 👈 field name match
  admin.addCourse
);
router.put(
  "/courses/:id",
  roleCheck("admin"),
  upload.single("poster"), // 🔥 REQUIRED
  admin.updateCourse
);
// Add these to adminRoutes.js

router.get("/student-initial-codes", roleCheck("admin"), admin.getStudentInitialCodes);
router.post("/student/assign-course", roleCheck("admin"), admin.assignCourseToStudent);
router.delete("/student-course/remove/:studentId/:courseId", roleCheck("admin"), admin.removeStudentCourse);

router.delete("/courses/:id", roleCheck("admin"), admin.deleteCourse);
router.post("/courses/:id/brochure", roleCheck("admin"), admin.uploadBrochure);
router.get("/courses/:id/brochure", admin.getBrochure);
router.get("/course-audit", roleCheck("admin"), admin.getCourseAudit);


// Employee CRUD
router.get("/employees", roleCheck("admin"), admin.getEmployeeData);
router.post(
  "/employee",
  uploadEmployeeFiles.fields([
    { name: "profile", maxCount: 1 },
    { name: "document", maxCount: 1 }
  ]),
  admin.addEmployee
);
router.get(
  "/employee/:id",
  roleCheck("admin"),
  admin.getEmployeeById
);

router.put(
  "/employee/:id",
  uploadEmployeeFiles.fields([
    { name: "profile", maxCount: 1 },
    { name: "document", maxCount: 1 }
  ]),
  admin.updateEmployee
);
router.delete("/employees/:id", roleCheck("admin"), admin.deleteEmployee);
router.get("/search-user", roleCheck("admin"), admin.searchUser);
router.put("/reset-password/:userId", roleCheck("admin"), admin.resetPassword);
router.post("/teacher/assign-course", roleCheck("admin"), admin.assignCourseToTeacher);
router.get("/faculty/no-course", roleCheck("admin"), admin.getFacultyWithoutCourse);
router.get(
  "/student-report/:id",
  roleCheck("admin"),
  report.generateStudentFullReportPDF
);


// Add to existing routes
router.get("/tables/manage", roleCheck("admin"), admin.getAllTablesForManagement);
router.post("/tables/bulk-delete/:table/pk/:pk", roleCheck("admin"), admin.bulkDeleteTableData);
router.get("/tables/export/:table", roleCheck("admin"), admin.exportTableData);

// Student Routes
router.post("/student/assign-course", roleCheck("admin"), admin.assignCourseToStudent);
router.get("/students/no-course", roleCheck("admin"), admin.getStudentsWithoutCourse);
router.get("/students", roleCheck("admin"), admin.getStudents);
// 👇 course ke enrolled students (ADMIN)
router.get(
  "/courses/:courseId/students",
  roleCheck("admin"),
  admin.getStudentsByCourse
);
router.get(
  "/course/:courseId/teacher", roleCheck("admin"),
  admin.getTeacherByCourse
);
router.post(
  "/certificate/preview",
  roleCheck("admin"),
  admin.previewCertificate
);

/* ======================================================
   CERTIFICATE MANAGEMENT (persistent, database-backed)
====================================================== */
const certificate = require("../controllers/certificateController");

// Generate + permanently save a certificate record
router.post("/certificate/generate", roleCheck("admin"), certificate.generateCertificate);

// List / search / filter all generated certificates
router.get("/certificate/list", roleCheck("admin"), certificate.listCertificates);

// Dynamic certificate statistics
router.get("/certificate/stats", roleCheck("admin"), certificate.getCertificateStats);

// Certificate details (keep AFTER /list and /stats)
router.get("/certificate/:id", roleCheck("admin"), certificate.getCertificateDetails);

// Download / inline-preview the stored certificate file
router.get("/certificate/:id/download", roleCheck("admin"), certificate.downloadCertificateAdmin);

// Revoke / restore a certificate
router.put("/certificate/:id/status", roleCheck("admin"), certificate.updateCertificateStatus);

// Permanently delete a certificate (DB record + stored PDF)
router.delete("/certificate/:id", roleCheck("admin"), certificate.deleteCertificate);

/* ======================================================
   STUDENT MARKS & FACULTY ACADEMIC PERMISSIONS FOR ADMIN
====================================================== */
// Marks CRUD / upload / update
router.get("/marks/all", roleCheck("admin"), teacher.getAllMarks);
router.get("/marks/student/:studentId/course/:courseId/exam/:examId", roleCheck("admin"), teacher.getStudentMarks);
router.post("/marks/student/:studentId/course/:courseId/exam/:examId", roleCheck("admin"), teacher.upsertMarks);
router.put("/marks/student/:studentId/course/:courseId/exam/:examId", roleCheck("admin"), teacher.upsertMarks);
router.delete("/marks/:marksId", roleCheck("admin"), teacher.deleteMarks);

// Exams by course
router.get("/exams/course/:courseId", roleCheck("admin"), teacher.getExamsByCourse);

// Attendance & course resources/assignments (faculty parity)
router.get("/attendance/student/:studentId/course/:courseId", roleCheck("admin"), teacher.getAttendanceHistory);
router.post("/attendance/student/:studentId/course/:courseId", roleCheck("admin"), teacher.markAttendance);
router.put("/attendance/:attendanceId", roleCheck("admin"), teacher.editAttendance);
router.post("/upload/resource/:courseId", roleCheck("admin"), upload.single("file"), teacher.uploadCourseResource);
router.post("/upload/assignment/:courseId", roleCheck("admin"), upload.single("file"), teacher.uploadAssignment);
router.delete("/resource/delete/:courseId/:resourceId", roleCheck("admin"), teacher.deleteCourseResource);
router.delete("/assignment/delete", roleCheck("admin"), teacher.deleteCourseAssignment);


module.exports = router;
