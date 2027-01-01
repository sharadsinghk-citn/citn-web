/**
 * Express Router for CITN Communication, Notification & Automation Platform
 * Mounted at `/api/admin/communication` (protected by JWT auth + roleCheck("admin")).
 *
 * Includes in-process sliding-window rate limiting on sensitive mutation routes (Part 19).
 */

const express = require("express");
const auth = require("../middleware/auth");
const roleCheck = require("../middleware/roleCheck");
const comm = require("../controllers/communicationController");

const router = express.Router();

// Lightweight in-memory admin API rate limiter for sensitive dispatch endpoints (Part 19)
const rateBuckets = new Map();
function sensitiveApiRateLimit(maxPerMinute = 30) {
  return (req, res, next) => {
    const key = `${req.user?.UserId || req.ip}:${req.path}`;
    const now = Date.now();
    const windowStart = now - 60000;
    const timestamps = (rateBuckets.get(key) || []).filter((t) => t > windowStart);

    if (timestamps.length >= maxPerMinute) {
      return res.status(429).json({
        message: "Too many administrative messaging requests. Please wait a moment and try again.",
      });
    }
    timestamps.push(now);
    rateBuckets.set(key, timestamps);
    next();
  };
}

router.use(auth);
router.use(roleCheck("admin"));

// Overview & Connection Health Manager
router.get("/overview", comm.getOverviewDashboard);
router.post("/health/check", comm.runHealthCheck);

// OpenWA WhatsApp session management (server-side only; the API key never reaches the browser)
const openwa = require("../controllers/openwaGatewayController");
router.get("/openwa/status", openwa.getStatus);
router.get("/openwa/qr", openwa.getQr);
router.post("/openwa/session/:action", sensitiveApiRateLimit(20), openwa.runAction);

// Recipient Search, Audience Preview, Preflight & SMS Segment Analysis
router.get("/metadata", comm.getAudienceFilterMetadata);
router.get("/recipients/search", comm.searchRecipients);
router.post("/recipients/preview", comm.previewRecipientsAndEstimate);
router.post("/preflight", comm.preflightCampaign);
router.post("/sms/analyze", comm.analyzeSmsText);

// Individual Messaging
router.post("/individual/send", sensitiveApiRateLimit(30), comm.sendIndividualMessage);

// Bulk, Festival, Event & Academic Campaigns
router.get("/campaigns", comm.listCampaigns);
router.post("/campaigns", sensitiveApiRateLimit(20), comm.createCampaign);
router.get("/campaigns/:id", comm.getCampaignById);
router.post("/campaigns/:id/control", sensitiveApiRateLimit(40), comm.controlCampaignAction);
router.get("/campaigns/:id/export", comm.exportCampaignReportCsv);

// Fee Pending Detection & Monthly Reminder Automation
router.get("/fee-reminders/analyze", comm.analyzeFeeEligibility);
router.post("/fee-reminders/analyze", comm.analyzeFeeEligibility);
router.get("/fee-reminders/runs", comm.listFeeReminderRuns);
router.post("/fee-reminders/runs", sensitiveApiRateLimit(15), comm.createFeeReminderRun);

// Message Templates Library
router.get("/templates", comm.listTemplates);
router.post("/templates", comm.createTemplate);
router.put("/templates/:id", comm.updateTemplate);
router.delete("/templates/:id", comm.deleteTemplate);

// Smart Notification Queue, Logs & Ambiguous Delivery Reconciliation
router.get("/queue", comm.listQueueJobs);
router.get("/queue/:id/logs", comm.getJobLogs);
router.post("/queue/:id/reconcile", comm.reconcileAmbiguousJobEndpoint);

// Student Communication History & Consent/Opt-Out Management
router.get("/history/student/:studentId", comm.getStudentCommunicationHistory);
router.get("/students/:studentId/history", comm.getStudentCommunicationHistory);
router.post("/preferences", comm.upsertCommunicationPreference);

// Gateway, Rate-Limit & Automation Settings
router.get("/settings", comm.getSettings);
router.put("/settings", comm.saveSettings);

module.exports = router;
