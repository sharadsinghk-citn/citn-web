const express = require("express");
const router = express.Router();
const enrollmentController = require("../controllers/enrollmentController");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");



// Public (students)
router.post("/", enrollmentController.createEnrollment);

router.use(auth);
// Admin
router.get("/", roleCheck("admin") ,  enrollmentController.getAllEnrollments);
router.patch("/:id/status", roleCheck("admin") ,enrollmentController.updateEnrollmentStatus);

module.exports = router;
