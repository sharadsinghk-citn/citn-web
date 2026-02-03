// backend/src/routes/teacherRoutes.js
const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const teacher = require("../controllers/teacherController");
const multer = require("multer");

const upload = multer();
const router = express.Router();

router.use(auth);
router.use(roleCheck("teacher" , "admin"));

router.get("/profile", roleCheck("teacher"), teacher.getTeacherProfile);

// assignment upload
router.post("/assignments/course/:courseId", upload.single("file"), teacher.uploadAssignment);

// attendance
router.post("/attendance/student/:studentId/course/:courseId", teacher.markAttendance);

// marks
router.post("/marks/student/:studentId/course/:courseId/exam/:examId", teacher.upsertMarks);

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

router.get("/my/courses", roleCheck("teacher"), teacher.getAssignedCourses);
router.get("/my/resources", roleCheck("teacher"), teacher.getMyCourseResources);
router.get("/my/assignments/:courseId", roleCheck("teacher"), teacher.getMyCourseAssignments);

router.post("/upload/resource/:courseId", roleCheck("teacher"), upload.single("file"), teacher.uploadCourseResource);
router.post("/upload/assignment/:courseId", roleCheck("teacher"), upload.single("file"), teacher.uploadAssignment);

router.put("/resource/update", roleCheck("teacher"), teacher.updateCourseResource);
router.delete(
  "/resource/delete/:courseId/:resourceId",
  roleCheck("teacher"),
  teacher.deleteCourseResource
);
router.delete("/assignment/delete", roleCheck("teacher"), teacher.deleteCourseAssignment);

module.exports = router;
