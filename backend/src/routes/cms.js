const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const cms = require("../controllers/cmsController");
const { upload } = require("../utils/cmsUpload");

const router = express.Router();

router.use(auth, roleCheck("admin"));

router.get("/media", cms.listMedia);
router.post("/media", upload.single("file"), cms.uploadMedia);
router.delete("/media/:id", cms.deleteMedia);

router.get("/gallery/categories", cms.listGalleryCategories);
router.post("/gallery/categories", cms.createGalleryCategory);
router.put("/gallery/categories/:id", cms.updateGalleryCategory);
router.delete("/gallery/categories/:id", cms.deleteGalleryCategory);
router.post("/gallery/categories/reorder", cms.reorderGalleryCategories);

router.get("/gallery", cms.listGalleryItems);
router.post("/gallery", upload.single("file"), cms.createGalleryItem);
router.put("/gallery/:id", upload.single("file"), cms.updateGalleryItem);
router.delete("/gallery/:id", cms.deleteGalleryItem);
router.post("/gallery/reorder", cms.reorderGalleryItems);

router.get("/social", cms.listSocial);
router.post("/social", upload.single("file"), cms.createSocial);
router.put("/social/:id", upload.single("file"), cms.updateSocial);
router.delete("/social/:id", cms.deleteSocial);
router.post("/social/reorder", cms.reorderSocial);

router.get("/slides", cms.listSlides);
router.post("/slides", upload.single("file"), cms.createSlide);
router.put("/slides/:id", upload.single("file"), cms.updateSlide);
router.delete("/slides/:id", cms.deleteSlide);
router.post("/slides/reorder", cms.reorderSlides);

router.get("/promotions", cms.listPromotions);
router.post("/promotions", upload.single("file"), cms.createPromotion);
router.put("/promotions/:id", upload.single("file"), cms.updatePromotion);
router.delete("/promotions/:id", cms.deletePromotion);

router.get("/course-categories", cms.listCourseCategories);
router.post("/course-categories", cms.createCourseCategory);
router.put("/course-categories/:id", cms.updateCourseCategory);
router.delete("/course-categories/:id", cms.deleteCourseCategory);

router.get("/course-tags", cms.listCourseTags);
router.post("/course-tags", cms.createCourseTag);
router.put("/course-tags/:id", cms.updateCourseTag);
router.delete("/course-tags/:id", cms.deleteCourseTag);

const pageSections = require("../controllers/pageSectionController");

router.get("/page-sections/meta", pageSections.sectionMeta);
router.get("/page-sections", pageSections.listSections);
router.post("/page-sections", upload.single("file"), pageSections.createSection);
router.get("/page-sections/:id", pageSections.getSection);
router.put("/page-sections/:id", upload.single("file"), pageSections.updateSection);
router.delete("/page-sections/:id", pageSections.deleteSection);
router.post("/page-sections/:id/duplicate", pageSections.duplicateSection);
router.post("/page-sections/reorder", pageSections.reorderSections);

router.get("/courses/:id/meta", cms.getCourseMeta);
router.put("/courses/:id/tags", cms.setCourseTags);

module.exports = router;
