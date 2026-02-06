const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const fees = require("../controllers/feesController");
const receipt = require("../controllers/reciptController")
const router = express.Router();

router.use(auth);

// Student apni fees dekh sakta hai, admin sab dekh sakta hai
router.get("/student/:id", roleCheck("admin","student"), fees.getStudentFees);
router.get("/earnings", roleCheck("admin"), fees.getTotalEarnings);
router.get("/pending/:month/:year", roleCheck("admin"), fees.getPendingFeesByMonth);
router.post("/pay/:studentId/:courseId", roleCheck("admin"), fees.addFeePayment);
router.get("/status/:id", roleCheck("admin"), fees.checkFeeStatus);
router.get("/installments/:id", roleCheck("admin","student"), fees.getInstallmentHistory);
router.get("/summary/:id", roleCheck("admin","student"), fees.getInstallmentSummary);
router.get("/installments/:id/course/:courseId", roleCheck("admin","student"), fees.getInstallmentByCourse);
router.get("/audit/fees/history", roleCheck("admin"), fees.getInstituteFeeEarningsHistory);
router.get("/audit/students/pending-fees", roleCheck("admin"), fees.getStudentsWithPendingInstallments);
router.get("/pending", roleCheck("admin"), fees.getCurrentMonthPendingFees);
router.get('/earnings/:period', roleCheck('admin'), fees.getEarningsByPeriod);
router.delete("/:id", roleCheck("admin"), fees.deleteFeePayment);
router.get("/years", roleCheck("admin"), fees.getFeeYears);
router.get("/receipt/:id", receipt.generateReceiptPDF);
router.get(
  "/receipt/history/:id",
  roleCheck("admin"),
  receipt.generateFullHistoryReceiptPDF
);

router.put("/:id", roleCheck("admin"), fees.updateFeePayment);

module.exports = router;
