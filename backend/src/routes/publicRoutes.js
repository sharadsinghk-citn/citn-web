// backend/src/routes/publicRoutes.js
const express = require("express");
const { connectDB } = require("../config/db");
const cms = require("../controllers/cmsController");
const certificate = require("../controllers/certificateController");
const router = express.Router();

router.get("/gallery", cms.publicGallery);

// 🎓 Public certificate verification (limited, non-private fields only)
router.get(
  "/certificate/verify/:certificateNumber",
  certificate.verifyCertificate
);

router.get("/social", cms.publicSocial);
router.get("/homepage", cms.publicHomepage);
router.get("/page-sections", require("../controllers/pageSectionController").publicPageSections);
router.get("/course-filters", cms.publicCourseFilters);
router.get("/courses/filter", cms.publicFilteredCourses);
router.get("/courses", async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT 
        CourseId,
        CourseName,
        CourseFees,
        CourseDuration,
        CourseDescription,
        CoursePoster
      FROM dbo.MasterCourse
      WHERE OnWeb = 1
      ORDER BY CourseName
    `);

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/studentPublic/courses", async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT 
        CourseId,
        CourseName,
        CourseFees,
        CourseDuration,
        CourseDescription,
        CoursePoster
      FROM dbo.MasterCourse
      ORDER BY CourseName
    `);

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/courses/StudentPublic/:id", async (req, res) => {
  const { id } = req.params;
  const pool = await connectDB();

  const result = await pool.request()
    .input("id", id)
    .query("SELECT * FROM MasterCourse WHERE CourseId = @id");

  if (!result.recordset.length) {
    return res.status(404).json({ message: "Course not found" });
  }

  res.json(result.recordset[0]);
});


router.get("/courses/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const pool = await connectDB();
    const result = await pool.request()
      .input("CourseId", id)
      .query(`
        SELECT 
          CourseId,
          CourseName,
          CourseFees,
          CourseDuration,
          CourseDescription,
          CoursePoster
        FROM dbo.MasterCourse
        WHERE CourseId = @CourseId AND OnWeb = 1
      `);

    if (result.recordset.length === 0) {
      return res.status(404).json({ message: "Course not found" });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});



module.exports = router;
