// backend/src/routes/teacherRoutes.js
const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const teacher = require("../controllers/teacherController");
const multer = require("multer");

const upload = multer();
const router = express.Router();

router.use(auth);
router.use(roleCheck("teacher", "admin"));

router.get("/profile", roleCheck("teacher", "admin"), teacher.getTeacherProfile);

// assignment upload
router.post("/assignments/course/:courseId", upload.single("file"), teacher.uploadAssignment);

// attendance
router.post("/attendance/student/:studentId/course/:courseId", teacher.markAttendance);
router.put("/attendance/:attendanceId", teacher.editAttendance);

// marks
router.post("/marks/student/:studentId/course/:courseId/exam/:examId", teacher.upsertMarks);
router.put("/marks/student/:studentId/course/:courseId/exam/:examId", teacher.upsertMarks);
router.delete("/marks/:marksId", teacher.deleteMarks);

router.get(
  "/marks/student/:studentId/course/:courseId/exam/:examId",
  teacher.getStudentMarks
);
router.get("/marks/all", teacher.getAllMarks);



router.get(
  "/attendance/student/:studentId/course/:courseId",
  teacher.getAttendanceHistory
);

router.get(
  "/exams/course/:courseId",
  teacher.getExamsByCourse
);


// course resources
router.post("/resources/course/:courseId", upload.single("file"), teacher.uploadCourseResource);
router.get("/resources/course/:courseId", teacher.getCourseResources);
router.get("/courses", teacher.getAssignedCourses);
router.get("/mycourse/students", teacher.getEnrolledStudentsForMyCourse);

router.get("/my/courses", roleCheck("teacher", "admin"), teacher.getAssignedCourses);
router.get("/my/resources", roleCheck("teacher", "admin"), teacher.getMyCourseResources);
router.get("/my/assignments/:courseId", roleCheck("teacher", "admin"), teacher.getMyCourseAssignments);

router.post("/upload/resource/:courseId", roleCheck("teacher", "admin"), upload.single("file"), teacher.uploadCourseResource);
router.post("/upload/assignment/:courseId", roleCheck("teacher", "admin"), upload.single("file"), teacher.uploadAssignment);

router.put("/resource/update", roleCheck("teacher", "admin"), teacher.updateCourseResource);
router.delete(
  "/resource/delete/:courseId/:resourceId",
  roleCheck("teacher", "admin"),
  teacher.deleteCourseResource
);
router.delete("/assignment/delete", roleCheck("teacher", "admin"), teacher.deleteCourseAssignment);

module.exports = router;
