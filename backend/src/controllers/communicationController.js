/**
 * CITN Communication, Notification & Automation Controller
 * Exposes all endpoints for:
 *   - Overview Dashboard & Analytics
 *   - Connection Health Manager & Manual Health Probe
 *   - Audience Filtering, Recipient Preview & Time Estimation
 *   - 10-Step Preflight Verification
 *   - Individual Messaging
 *   - Bulk Messaging & Festival/Event/Academic Campaigns
 *   - Live Campaign Monitoring, Pause, Resume, Cancel, Retry Failed & CSV Export
 *   - Fee Pending Detection, Monthly Reminder Runs, Admin Approval & Reconciliation
 *   - Message Templates CRUD + Variable/Segment Preview
 *   - Smart Notification Queue Inspector & Ambiguous Job Reconciliation
 *   - Communication History (Global + Per-Student) & Consent/Opt-Out Management
 *   - Gateway, Rate-Limit, Circuit-Breaker & Automatic Fallback Settings
 */

const { connectDB } = require("../config/db");
const {
  CHANNELS,
  RECIPIENT_TYPES,
  CONNECTION_STATES,
  PURPOSE_CATEGORIES,
  ELIGIBILITY_STATUSES,
  SUPPORTED_PLACEHOLDERS,
  TEMPLATE_CATEGORIES,
} = require("../services/communication/constants");
const {
  normalizePhoneNumber,
  calculateSmsSegments,
  extractPlaceholders,
  renderMessageTemplate,
} = require("../services/communication/phoneAndSmsUtils");
const {
  checkAllConnections,
  checkSqlServerHealth,
} = require("../services/communication/connectionHealthManager");
const {
  estimateCampaignDuration,
} = require("../services/communication/timeEstimationEngine");
const {
  getSystemSettings,
  updateSystemSettings,
  recordAuditLog,
} = require("../services/communication/settingsService");
const {
  evaluateAudienceAndPreview,
  evaluateFeeReminderEligibility,
} = require("../services/communication/recipientEligibilityEngine");
const {
  runCampaignPreflight,
  createAndQueueCampaign,
  controlCampaign,
  getCampaignLiveDetails,
  reconcileAmbiguousJob,
} = require("../services/communication/notificationEngine");

async function assertSqlAvailable(res) {
  const sqlHealth = await checkSqlServerHealth();
  if (sqlHealth.status !== CONNECTION_STATES.CONNECTED) {
    res.status(503).json({
      message: "Microsoft SQL Server is currently unavailable.",
      errorCode: sqlHealth.errorCode || "SQL_SERVER_UNAVAILABLE",
      error: sqlHealth.errorMessage,
      health: sqlHealth,
    });
    return false;
  }
  return true;
}

/* ============================================================================
 * 1. OVERVIEW DASHBOARD & HEALTH
 * ============================================================================ */
exports.getOverviewDashboard = async (req, res) => {
  try {
    const settings = await getSystemSettings();
    const health = await checkAllConnections(settings);

    if (health.components.SQL_SERVER.status !== CONNECTION_STATES.CONNECTED) {
      return res.status(503).json({
        message: "Microsoft SQL Server is offline; displaying live connection diagnostics.",
        health,
        stats: null,
        activeCampaigns: [],
      });
    }

    const pool = await connectDB();

    const [queueStatsRes, campStatsRes, recentCampRes, recentLogsRes] = await Promise.all([
      pool.request().query(`
        SELECT
          COUNT(*) AS totalMessages,
          SUM(CASE WHEN Status IN ('ACCEPTED', 'DELIVERED') THEN 1 ELSE 0 END) AS sentAccepted,
          SUM(CASE WHEN Status = 'DELIVERED' THEN 1 ELSE 0 END) AS deliveredVerified,
          SUM(CASE WHEN Status IN ('PENDING', 'SCHEDULED', 'PROCESSING') THEN 1 ELSE 0 END) AS pending,
          SUM(CASE WHEN Status = 'FAILED' THEN 1 ELSE 0 END) AS failed,
          SUM(CASE WHEN Status = 'RETRYING' THEN 1 ELSE 0 END) AS retrying,
          SUM(CASE WHEN Status = 'AMBIGUOUS' THEN 1 ELSE 0 END) AS ambiguous,
          SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelled,
          SUM(CASE WHEN Status = 'FALLBACK_TRIGGERED' THEN 1 ELSE 0 END) AS fallbackTriggered,
          SUM(CASE WHEN Channel = 'WHATSAPP' AND Status IN ('ACCEPTED', 'DELIVERED') THEN 1 ELSE 0 END) AS whatsappSent,
          SUM(CASE WHEN Channel = 'SMS' AND Status IN ('ACCEPTED', 'DELIVERED') THEN 1 ELSE 0 END) AS smsSent
        FROM dbo.NotificationQueue
      `),
      pool.request().query(`
        SELECT
          COUNT(*) AS totalCampaigns,
          SUM(CASE WHEN Status IN ('RUNNING', 'QUEUED', 'PAUSED', 'DEGRADED') THEN 1 ELSE 0 END) AS activeCampaigns,
          SUM(CASE WHEN Status = 'SCHEDULED' THEN 1 ELSE 0 END) AS scheduledCampaigns,
          SUM(CASE WHEN Status IN ('COMPLETED', 'COMPLETED_WITH_ERRORS') THEN 1 ELSE 0 END) AS completedCampaigns
        FROM dbo.Campaigns
      `),
      pool.request().query(`
        SELECT TOP 8
          Id, CampaignName, CampaignType, PurposeCategory, Status, ChannelMode,
          TotalEligible, TotalJobs, ScheduledAt, StartedAt, CompletedAt, CreatedAt
        FROM dbo.Campaigns
        ORDER BY CreatedAt DESC
      `),
      pool.request().query(`
        SELECT TOP 10
          Id, ActorUserName, ActionType, EntityType, EntityId, Summary, CreatedAt
        FROM dbo.CommunicationAuditLogs
        ORDER BY CreatedAt DESC
      `),
    ]);

    const q = queueStatsRes.recordset?.[0] || {};
    const c = campStatsRes.recordset?.[0] || {};

    res.json({
      health,
      stats: {
        totalMessages: Number(q.totalMessages) || 0,
        sentAccepted: Number(q.sentAccepted) || 0,
        deliveredVerified: Number(q.deliveredVerified) || 0,
        pending: Number(q.pending) || 0,
        failed: Number(q.failed) || 0,
        retrying: Number(q.retrying) || 0,
        ambiguous: Number(q.ambiguous) || 0,
        cancelled: Number(q.cancelled) || 0,
        fallbackTriggered: Number(q.fallbackTriggered) || 0,
        whatsappSent: Number(q.whatsappSent) || 0,
        smsSent: Number(q.smsSent) || 0,
        totalCampaigns: Number(c.totalCampaigns) || 0,
        activeCampaigns: Number(c.activeCampaigns) || 0,
        scheduledCampaigns: Number(c.scheduledCampaigns) || 0,
        completedCampaigns: Number(c.completedCampaigns) || 0,
      },
      recentCampaigns: recentCampRes.recordset || [],
      recentAuditLogs: recentLogsRes.recordset || [],
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.runHealthCheck = async (req, res) => {
  try {
    const settings = await getSystemSettings({ forceRefresh: true });
    const health = await checkAllConnections(settings);
    res.json(health);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ============================================================================
 * 2. RECIPIENT SEARCH, AUDIENCE PREVIEW, PREFLIGHT & TIME ESTIMATION
 * ============================================================================ */
exports.getAudienceFilterMetadata = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const pool = await connectDB();

    const [coursesRes, batchesRes, branchesRes] = await Promise.all([
      pool.request().query(`
        SELECT CourseId, CourseName, CourseFees, CourseDuration
        FROM dbo.MasterCourse
        WHERE ISNULL(Active, 1) = 1
        ORDER BY CourseName
      `),
      pool.request().query(`
        SELECT TimeTableId, CourseId, FromTime, ToTime, FromAMPM, ToAMPM
        FROM dbo.MasterTimeTable
        WHERE ISNULL(Active, 1) = 1
        ORDER BY TimeTableId DESC
      `),
      pool.request().query(`
        SELECT DISTINCT BranchName
        FROM dbo.StudentRegistration
        WHERE BranchName IS NOT NULL AND LTRIM(RTRIM(BranchName)) <> ''
        ORDER BY BranchName
      `),
    ]);

    res.json({
      courses: coursesRes.recordset || [],
      batches: batchesRes.recordset || [],
      branches: (branchesRes.recordset || []).map((r) => r.BranchName),
      supportedPlaceholders: SUPPORTED_PLACEHOLDERS,
      templateCategories: Object.values(TEMPLATE_CATEGORIES),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.searchRecipients = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const {
      search = "",
      courseId = "",
      timeTableId = "",
      status = "active",
      limit = 50,
    } = req.query;

    const pool = await connectDB();
    const sqlReq = pool.request();
    sqlReq.input("limit", Math.min(200, Math.max(1, Number(limit) || 50)));

    const clauses = [];
    if (status === "active") clauses.push("ISNULL(s.Active, 1) = 1");
    else if (status === "inactive") clauses.push("ISNULL(s.Active, 1) = 0");

    if (search && String(search).trim()) {
      sqlReq.input("q", `%${String(search).trim()}%`);
      clauses.push(`(
        s.StudentFirstName LIKE @q OR
        s.StudentLastName LIKE @q OR
        (s.StudentFirstName + ' ' + ISNULL(s.StudentLastName, '')) LIKE @q OR
        s.RegistrationNumber LIKE @q OR
        s.ContactNo LIKE @q OR
        s.FathersMobileNo LIKE @q OR
        s.MothersMobileNo LIKE @q
      )`);
    }

    if (courseId && Number(courseId)) {
      sqlReq.input("cid", Number(courseId));
      clauses.push(`EXISTS (
        SELECT 1 FROM dbo.StudentCourseMap scm
        WHERE scm.StudentId = s.StudentId AND scm.CourseId = @cid AND ISNULL(scm.Active, 1) = 1
      )`);
    }

    if (timeTableId && Number(timeTableId)) {
      sqlReq.input("tid", Number(timeTableId));
      clauses.push(`EXISTS (
        SELECT 1 FROM dbo.StudentTimeTable stt
        WHERE stt.StudentId = s.StudentId AND stt.TimeTableId = @tid AND ISNULL(stt.Active, 1) = 1
      )`);
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

    const result = await sqlReq.query(`
      SELECT TOP (@limit)
        s.StudentId,
        s.RegistrationNumber,
        s.StudentFirstName,
        s.StudentLastName,
        s.ContactNo,
        s.FathersName,
        s.FathersMobileNo,
        s.MothersName,
        s.MothersMobileNo,
        s.BranchName,
        s.Active,
        s.Status,
        (
          SELECT STRING_AGG(mc.CourseName, ', ')
          FROM dbo.StudentCourseMap scm
          JOIN dbo.MasterCourse mc ON mc.CourseId = scm.CourseId
          WHERE scm.StudentId = s.StudentId AND ISNULL(scm.Active, 1) = 1
        ) AS CourseNames
      FROM dbo.StudentRegistration s
      ${whereSql}
      ORDER BY s.StudentId DESC
    `);

    res.json({
      count: result.recordset.length,
      students: result.recordset,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.previewRecipientsAndEstimate = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const settings = await getSystemSettings();

    const {
      audienceParams = {},
      channelMode = CHANNELS.BOTH,
      whatsappMessageBody = "",
      smsMessageBody = "",
      whatsappRateLimitOverride = null,
      smsRateLimitOverride = null,
    } = req.body || {};

    const preview = await evaluateAudienceAndPreview({
      ...audienceParams,
      channelMode,
      settings,
    });

    const waRate = { ...settings.whatsappRateLimit, ...(whatsappRateLimitOverride || {}) };
    const smsRate = { ...settings.smsRateLimit, ...(smsRateLimitOverride || {}) };

    const timeEstimate = estimateCampaignDuration({
      totalRecipients: preview.summary.eligibleRecipients,
      whatsappJobs: preview.summary.whatsappEligibleJobs,
      smsJobs: preview.summary.smsEligibleJobs,
      excludedCount: preview.summary.excludedRecipients,
      whatsappRateLimit: waRate,
      smsRateLimit: smsRate,
    });

    const sampleEligible = preview.recipients.find(
      (r) => r.eligibilityStatus === ELIGIBILITY_STATUSES.ELIGIBLE
    );
    const sampleVars = sampleEligible?.variables || {
      studentName: "Aarav Verma",
      registrationNumber: "CITN/26/0001",
      parentName: "Mr. Verma",
      courseName: "ADCA",
      batchName: "09:00 AM - 11:00 AM",
      pendingAmount: "2500",
      dueDate: "2026-11-10",
      paymentMonth: "November 2026",
      testDate: "2026-11-30",
      instituteName: settings.general?.instituteName || "CITN Institute",
      adminContact: settings.general?.adminContact || "+91-8700971745",
    };

    const waRendered = whatsappMessageBody
      ? renderMessageTemplate(whatsappMessageBody, sampleVars)
      : null;
    const smsRendered = smsMessageBody
      ? renderMessageTemplate(smsMessageBody, sampleVars)
      : null;

    res.json({
      summary: preview.summary,
      recipients: preview.recipients.slice(0, 300),
      totalRecipientsReturned: Math.min(300, preview.recipients.length),
      timeEstimate,
      messagePreview: {
        sampleVariables: sampleVars,
        whatsapp: waRendered,
        sms: smsRendered
          ? {
              ...smsRendered,
              segments: calculateSmsSegments(smsRendered.rendered),
            }
          : null,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.preflightCampaign = async (req, res) => {
  try {
    const report = await runCampaignPreflight(req.body || {});
    res.json(report);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
};

exports.analyzeSmsText = async (req, res) => {
  const { text = "", variables = {} } = req.body || {};
  const rendered = renderMessageTemplate(text, variables);
  const segments = calculateSmsSegments(rendered.rendered);
  res.json({
    ...rendered,
    segments,
  });
};

/* ============================================================================
 * 3. INDIVIDUAL MESSAGING (Part 6)
 * ============================================================================ */
exports.sendIndividualMessage = async (req, res) => {
  try {
    const {
      title = "Individual Message",
      studentIds = [],
      manualNumbers = [],
      recipientMode = RECIPIENT_TYPES.STUDENT,
      channelMode = CHANNELS.BOTH,
      purposeCategory = PURPOSE_CATEGORIES.TRANSACTIONAL,
      whatsappTemplateId = null,
      smsTemplateId = null,
      whatsappMessageBody = "",
      smsMessageBody = "",
      idempotencyKey = null,
      skipLiveGatewayGate = false,
    } = req.body || {};

    if ((!Array.isArray(studentIds) || studentIds.length === 0) && (!Array.isArray(manualNumbers) || manualNumbers.length === 0)) {
      return res.status(400).json({ message: "Select at least one student or recipient" });
    }

    const result = await createAndQueueCampaign({
      campaignName: title,
      campaignType: "INDIVIDUAL",
      purposeCategory,
      description: `Individual message to ${studentIds.length} student selection(s)`,
      channelMode,
      audienceParams: {
        audienceFilter: studentIds.length > 0 ? "CUSTOM_SELECTED" : "MANUAL_NUMBERS_ONLY",
        studentIds,
        manualNumbers,
        recipientMode,
        purposeCategory,
      },
      whatsappTemplateId,
      smsTemplateId,
      whatsappMessageBody: whatsappMessageBody || smsMessageBody,
      smsMessageBody: smsMessageBody || whatsappMessageBody,
      messageTitle: title,
      idempotencyKey,
      skipLiveGatewayGate,
      user: req.user,
      ipAddress: req.ip,
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({
      message: err.message,
      code: err.code || null,
      health: err.health || null,
    });
  }
};

/* ============================================================================
 * 4. BULK, FESTIVAL, EVENT & ACADEMIC CAMPAIGNS (Part 7, Part 11, Part 13)
 * ============================================================================ */
exports.createCampaign = async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.campaignName || !String(body.campaignName).trim()) {
      return res.status(400).json({ message: "CampaignName is required" });
    }

    const result = await createAndQueueCampaign({
      campaignName: String(body.campaignName).trim(),
      campaignType: body.campaignType || "BULK",
      purposeCategory: body.purposeCategory || PURPOSE_CATEGORIES.ACADEMIC,
      description: body.description || null,
      channelMode: body.channelMode || CHANNELS.BOTH,
      audienceParams: body.audienceParams || {},
      whatsappTemplateId: body.whatsappTemplateId || null,
      smsTemplateId: body.smsTemplateId || null,
      whatsappMessageBody: body.whatsappMessageBody || "",
      smsMessageBody: body.smsMessageBody || "",
      messageTitle: body.campaignName,
      rateLimitConfiguration: body.rateLimitConfiguration || null,
      fallbackConfiguration: body.fallbackConfiguration || null,
      scheduledAt: body.scheduledAt || null,
      timezone: body.timezone || "Asia/Kolkata",
      saveAsDraft: Boolean(body.saveAsDraft),
      requiresApproval: Boolean(body.requiresApproval),
      autoApprove: body.autoApprove !== false,
      idempotencyKey: body.idempotencyKey || null,
      skipLiveGatewayGate: Boolean(body.skipLiveGatewayGate),
      user: req.user,
      ipAddress: req.ip,
    });

    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({
      message: err.message,
      code: err.code || null,
      health: err.health || null,
    });
  }
};

exports.listCampaigns = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const { status = "", type = "", page = 1, pageSize = 25 } = req.query;
    const pool = await connectDB();
    const sqlReq = pool.request();

    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 25));
    const offset = (p - 1) * ps;
    sqlReq.input("offset", offset).input("ps", ps);

    const clauses = [];
    if (status) {
      sqlReq.input("status", status);
      clauses.push("c.Status = @status");
    }
    if (type) {
      sqlReq.input("type", type);
      clauses.push("c.CampaignType = @type");
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

    const result = await sqlReq.query(`
      SELECT
        c.*,
        ISNULL(qAgg.sentCount, 0) AS SentCount,
        ISNULL(qAgg.failedCount, 0) AS FailedCount,
        ISNULL(qAgg.pendingCount, 0) AS PendingCount,
        COUNT(*) OVER() AS TotalCount
      FROM dbo.Campaigns c
      OUTER APPLY (
        SELECT
          SUM(CASE WHEN q.Status IN ('ACCEPTED', 'DELIVERED') THEN 1 ELSE 0 END) AS sentCount,
          SUM(CASE WHEN q.Status IN ('FAILED', 'AMBIGUOUS') THEN 1 ELSE 0 END) AS failedCount,
          SUM(CASE WHEN q.Status IN ('PENDING', 'SCHEDULED', 'PROCESSING', 'RETRYING') THEN 1 ELSE 0 END) AS pendingCount
        FROM dbo.NotificationQueue q
        WHERE q.CampaignId = c.Id
      ) qAgg
      ${whereSql}
      ORDER BY c.CreatedAt DESC
      OFFSET @offset ROWS FETCH NEXT @ps ROWS ONLY
    `);

    const rows = result.recordset || [];
    const total = rows[0]?.TotalCount ?? 0;

    res.json({
      campaigns: rows,
      page: p,
      pageSize: ps,
      total,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getCampaignById = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const details = await getCampaignLiveDetails(req.params.id);
    if (!details) return res.status(404).json({ message: "Campaign not found" });

    const pool = await connectDB();
    const recipRes = await pool
      .request()
      .input("cid", Number(req.params.id))
      .query(`
        SELECT TOP 300 *
        FROM dbo.CampaignRecipients
        WHERE CampaignId = @cid
        ORDER BY Id ASC
      `);

    const jobsRes = await pool
      .request()
      .input("cid", Number(req.params.id))
      .query(`
        SELECT TOP 300
          Id, NotificationEventId, IsFallback, FallbackReason, StudentId, RegistrationNumber,
          RecipientType, RecipientName, RecipientPhone, Channel, Provider, Status,
          RetryCount, MaxRetries, ProviderMessageId, LastErrorCode, LastErrorMessage,
          CreatedAt, SentAt, DeliveredAt
        FROM dbo.NotificationQueue
        WHERE CampaignId = @cid
        ORDER BY Id ASC
      `);

    res.json({
      ...details,
      recipients: recipRes.recordset || [],
      jobs: jobsRes.recordset || [],
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.controlCampaignAction = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const { id } = req.params;
    const { action } = req.body || {};
    const updated = await controlCampaign(id, action, req.user, req.ip);
    res.json(updated);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
};

exports.exportCampaignReportCsv = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const pool = await connectDB();
    const cid = Number(req.params.id);

    const jobsRes = await pool
      .request()
      .input("cid", cid)
      .query(`
        SELECT
          Id, NotificationEventId, RegistrationNumber, RecipientName, RecipientType,
          RecipientPhone, Channel, Provider, Status, IsFallback, FallbackReason,
          RetryCount, ProviderMessageId, LastErrorCode, LastErrorMessage, CreatedAt, SentAt
        FROM dbo.NotificationQueue
        WHERE CampaignId = @cid
        ORDER BY Id ASC
      `);

    const headers = [
      "JobId",
      "EventId",
      "RegistrationNumber",
      "RecipientName",
      "RecipientType",
      "Phone",
      "Channel",
      "Provider",
      "Status",
      "IsFallback",
      "FallbackReason",
      "RetryCount",
      "ProviderMessageId",
      "ErrorCode",
      "ErrorMessage",
      "CreatedAt",
      "SentAt",
    ];

    const esc = (v) => {
      if (v === null || v === undefined) return "";
      const s = v instanceof Date ? v.toISOString() : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const lines = [headers.join(",")];
    for (const r of jobsRes.recordset || []) {
      lines.push(
        [
          r.Id,
          r.NotificationEventId,
          r.RegistrationNumber,
          r.RecipientName,
          r.RecipientType,
          r.RecipientPhone,
          r.Channel,
          r.Provider,
          r.Status,
          r.IsFallback ? "YES" : "NO",
          r.FallbackReason,
          r.RetryCount,
          r.ProviderMessageId,
          r.LastErrorCode,
          r.LastErrorMessage,
          r.CreatedAt,
          r.SentAt,
        ]
          .map(esc)
          .join(",")
      );
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="campaign_${cid}_report.csv"`
    );
    res.send(lines.join("\n"));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ============================================================================
 * 5. FEE PENDING DETECTION & REMINDER AUTOMATION (Part 12)
 * ============================================================================ */
exports.analyzeFeeEligibility = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const settings = await getSystemSettings();
    const {
      billingPeriod = null,
      dueDateOverride = null,
      excludedStudentIds = [],
      approvedReviewStudentIds = [],
      courseId = null,
    } = req.body || req.query || {};

    const analysis = await evaluateFeeReminderEligibility({
      billingPeriod,
      dueDateOverride,
      excludedStudentIds: Array.isArray(excludedStudentIds) ? excludedStudentIds : [],
      approvedReviewStudentIds: Array.isArray(approvedReviewStudentIds)
        ? approvedReviewStudentIds
        : [],
      courseId: courseId || null,
      settings,
    });

    // Strip internal rawStudent object from API response
    const cleanEligible = analysis.eligible.map(({ rawStudent, ...rest }) => rest);

    res.json({
      ...analysis,
      eligible: cleanEligible,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createFeeReminderRun = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const settings = await getSystemSettings();
    const pool = await connectDB();

    const {
      billingPeriod,
      dueDateOverride = null,
      excludedStudentIds = [],
      approvedReviewStudentIds = [],
      courseId = null,
      channelMode = CHANNELS.BOTH,
      recipientMode = RECIPIENT_TYPES.BOTH, // Student + Parent
      whatsappMessageBody = "",
      smsMessageBody = "",
      approveAndExecuteNow = false,
      skipLiveGatewayGate = false,
      idempotencyKey = null,
    } = req.body || {};

    const analysis = await evaluateFeeReminderEligibility({
      billingPeriod,
      dueDateOverride,
      excludedStudentIds,
      approvedReviewStudentIds,
      courseId,
      settings,
    });

    // Load default polite Fee Reminder templates if custom bodies were not provided
    const tplRes = await pool.request().query(`
      SELECT Id, TemplateCode, MessageContent
      FROM dbo.MessageTemplates
      WHERE TemplateCode IN ('FEE_REMINDER_WA', 'FEE_REMINDER_SMS')
    `);
    const tplMap = new Map((tplRes.recordset || []).map((t) => [t.TemplateCode, t]));
    const finalWaBody =
      whatsappMessageBody || tplMap.get("FEE_REMINDER_WA")?.MessageContent || "";
    const finalSmsBody =
      smsMessageBody || tplMap.get("FEE_REMINDER_SMS")?.MessageContent || "";

    const requireApproval = settings.feeAutomation?.requireAdminApproval !== false;
    const isApprovedNow = Boolean(approveAndExecuteNow);

    // Record FeeReminderRun row
    const runIns = await pool
      .request()
      .input("period", analysis.billingPeriod)
      .input("status", isApprovedNow ? "APPROVED_QUEUED" : "PENDING_APPROVAL")
      .input("eval", analysis.totalEvaluated)
      .input("elig", analysis.totalEligible)
      .input("excl", analysis.totalExcluded)
      .input("rev", analysis.totalNeedsReview)
      .input("amt", analysis.totalPendingAmount)
      .input(
        "snap",
        JSON.stringify({
          dueDate: analysis.dueDate,
          channelMode,
          recipientMode,
          courseId,
        })
      )
      .input("exclJson", JSON.stringify(excludedStudentIds || []))
      .input("appJson", JSON.stringify(approvedReviewStudentIds || []))
      .input("reqApp", requireApproval ? 1 : 0)
      .input("appBy", isApprovedNow ? req.user?.UserId || 1 : null)
      .input("appAt", isApprovedNow ? new Date() : null)
      .input("createdBy", req.user?.UserId || 1)
      .query(`
        INSERT INTO dbo.FeeReminderRuns (
          BillingPeriod, RunStatus, TotalEvaluated, TotalEligible, TotalExcluded,
          TotalNeedsReview, TotalPendingAmount, AnalysisSnapshotJson,
          ExcludedStudentIdsJson, ApprovedStudentIdsJson,
          RequireApproval, ApprovedBy, ApprovedAt, CreatedBy
        )
        VALUES (
          @period, @status, @eval, @elig, @excl,
          @rev, @amt, @snap,
          @exclJson, @appJson,
          @reqApp, @appBy, @appAt, @createdBy
        );
        SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
      `);

    const runId = runIns.recordset[0].Id;

    // Build pre-evaluated campaign recipients from verified fee eligibility records
    const wantWa = channelMode === CHANNELS.WHATSAPP || channelMode === CHANNELS.BOTH;
    const wantSms = channelMode === CHANNELS.SMS || channelMode === CHANNELS.BOTH;
    const seen = new Set();
    const campaignRecipients = [];
    let waJobs = 0;
    let smsJobs = 0;

    for (const item of analysis.eligible) {
      const vars = {
        studentName: item.studentName,
        registrationNumber: item.registrationNumber || "N/A",
        parentName: item.parentName || "Parent/Guardian",
        courseName: item.courseName || "Assigned Course",
        batchName: item.rawStudent?.BatchLabelsCsv || item.rawStudent?.BranchName || "Regular Batch",
        pendingAmount: Number(item.pendingAmount).toFixed(0),
        dueDate: item.dueDate,
        paymentMonth: analysis.billingPeriod,
        testDate: "",
        instituteName: settings.general?.instituteName || "CITN Institute",
        adminContact: settings.general?.adminContact || "+91-8700971745",
      };

      const targets = [];
      if (
        (recipientMode === RECIPIENT_TYPES.STUDENT || recipientMode === RECIPIENT_TYPES.BOTH) &&
        item.normalizedStudentPhone
      ) {
        targets.push({
          type: RECIPIENT_TYPES.STUDENT,
          phone: item.normalizedStudentPhone,
          name: item.studentName,
          waOk: item.consent.studentWhatsApp,
          smsOk: item.consent.studentSms,
        });
      }
      if (
        (recipientMode === RECIPIENT_TYPES.PARENT || recipientMode === RECIPIENT_TYPES.BOTH) &&
        item.normalizedParentPhone
      ) {
        targets.push({
          type: RECIPIENT_TYPES.PARENT,
          phone: item.normalizedParentPhone,
          name: item.parentName,
          waOk: item.consent.parentWhatsApp,
          smsOk: item.consent.parentSms,
        });
      }

      for (const t of targets) {
        const selectedChannels = [];
        if (wantWa && t.waOk && !seen.has(`WA:${t.phone}`)) {
          seen.add(`WA:${t.phone}`);
          selectedChannels.push(CHANNELS.WHATSAPP);
          waJobs++;
        }
        if (wantSms && t.smsOk && !seen.has(`SMS:${t.phone}`)) {
          seen.add(`SMS:${t.phone}`);
          selectedChannels.push(CHANNELS.SMS);
          smsJobs++;
        }

        if (selectedChannels.length > 0) {
          campaignRecipients.push({
            studentId: item.studentId,
            courseId: item.courseId,
            registrationNumber: item.registrationNumber,
            recipientName: t.name,
            recipientType: t.type,
            phoneNumber: t.phone,
            studentClassification: item.classification,
            eligibilityStatus: ELIGIBILITY_STATUSES.ELIGIBLE,
            exclusionReason: null,
            selectedChannels,
            pendingAmount: item.pendingAmount,
            dueDate: item.dueDate,
            variables: vars,
          });
        }
      }
    }

    for (const ex of analysis.excluded) {
      campaignRecipients.push({
        studentId: ex.studentId,
        registrationNumber: ex.registrationNumber,
        recipientName: ex.studentName,
        recipientType: RECIPIENT_TYPES.STUDENT,
        phoneNumber: ex.studentPhone,
        studentClassification: ex.classification,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        exclusionReason: ex.reason,
        selectedChannels: [],
        pendingAmount: ex.pendingAmount,
        dueDate: ex.dueDate,
      });
    }

    let campaignResult = null;
    if (campaignRecipients.some((r) => r.eligibilityStatus === ELIGIBILITY_STATUSES.ELIGIBLE)) {
      campaignResult = await createAndQueueCampaign({
        campaignName: `Fee Reminder — ${analysis.billingPeriod}`,
        campaignType: "FEE_REMINDER",
        purposeCategory: PURPOSE_CATEGORIES.FEE_REMINDER,
        description: `Verified fee reminder run #${runId} for billing period ${analysis.billingPeriod}`,
        channelMode,
        audienceParams: { billingPeriod: analysis.billingPeriod, recipientMode },
        whatsappTemplateId: tplMap.get("FEE_REMINDER_WA")?.Id || null,
        smsTemplateId: tplMap.get("FEE_REMINDER_SMS")?.Id || null,
        whatsappMessageBody: finalWaBody,
        smsMessageBody: finalSmsBody,
        requiresApproval: requireApproval,
        autoApprove: isApprovedNow,
        feeReminderRunId: runId,
        preEvaluatedRecipients: {
          summary: {
            totalMatchedRecords: analysis.totalEvaluated,
            eligibleRecipients: campaignRecipients.filter(
              (r) => r.eligibilityStatus === ELIGIBILITY_STATUSES.ELIGIBLE
            ).length,
            excludedRecipients: analysis.totalExcluded,
            needsVerification: analysis.totalNeedsReview,
            whatsappEligibleJobs: waJobs,
            smsEligibleJobs: smsJobs,
          },
          recipients: campaignRecipients,
        },
        idempotencyKey: idempotencyKey || null,
        skipLiveGatewayGate: !isApprovedNow || skipLiveGatewayGate,
        user: req.user,
        ipAddress: req.ip,
      });

      await pool
        .request()
        .input("rid", runId)
        .input("cid", campaignResult.campaign.Id)
        .query("UPDATE dbo.FeeReminderRuns SET CampaignId = @cid WHERE Id = @rid");
    }

    res.json({
      runId,
      billingPeriod: analysis.billingPeriod,
      status: isApprovedNow ? "APPROVED_QUEUED" : "PENDING_APPROVAL",
      summary: {
        totalEvaluated: analysis.totalEvaluated,
        totalEligible: analysis.totalEligible,
        totalExcluded: analysis.totalExcluded,
        totalNeedsReview: analysis.totalNeedsReview,
        totalPendingAmount: analysis.totalPendingAmount,
      },
      campaign: campaignResult?.campaign || null,
      queuedJobs: campaignResult?.queuedJobs || 0,
    });
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
};

exports.listFeeReminderRuns = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT TOP 50
        fr.*,
        c.Status AS CampaignStatus,
        c.TotalJobs
      FROM dbo.FeeReminderRuns fr
      LEFT JOIN dbo.Campaigns c ON c.Id = fr.CampaignId
      ORDER BY fr.CreatedAt DESC
    `);
    res.json(result.recordset || []);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ============================================================================
 * 6. MESSAGE TEMPLATES LIBRARY (Part 14)
 * ============================================================================ */
exports.listTemplates = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const { category = "", channel = "", activeOnly = "false" } = req.query;
    const pool = await connectDB();
    const sqlReq = pool.request();

    const clauses = [];
    if (category) {
      sqlReq.input("cat", category);
      clauses.push("TemplateCategory = @cat");
    }
    if (channel) {
      sqlReq.input("chan", channel);
      clauses.push("(Channel = @chan OR Channel = 'BOTH')");
    }
    if (activeOnly === "true") {
      clauses.push("IsActive = 1");
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

    const result = await sqlReq.query(`
      SELECT *
      FROM dbo.MessageTemplates
      ${whereSql}
      ORDER BY IsSystem DESC, TemplateCategory ASC, TemplateName ASC
    `);

    const enriched = (result.recordset || []).map((t) => ({
      ...t,
      placeholders: extractPlaceholders(t.MessageContent),
      smsMetrics: calculateSmsSegments(t.MessageContent),
    }));

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createTemplate = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const {
      templateName,
      templateCategory = TEMPLATE_CATEGORIES.CUSTOM_MESSAGE,
      channel = CHANNELS.BOTH,
      messageContent,
      dltTemplateId = null,
      dltSenderId = null,
      isActive = true,
    } = req.body || {};

    if (!templateName || !messageContent) {
      return res.status(400).json({ message: "templateName and messageContent are required" });
    }

    const pool = await connectDB();
    const ins = await pool
      .request()
      .input("name", String(templateName).trim())
      .input("cat", templateCategory)
      .input("chan", channel)
      .input("content", messageContent)
      .input("dltId", dltTemplateId || null)
      .input("dltSender", dltSenderId || null)
      .input("active", isActive ? 1 : 0)
      .input("uid", req.user?.UserId || null)
      .query(`
        INSERT INTO dbo.MessageTemplates (
          TemplateName, TemplateCategory, Channel, MessageContent,
          DltTemplateId, DltSenderId, IsSystem, IsActive, CreatedBy
        )
        VALUES (@name, @cat, @chan, @content, @dltId, @dltSender, 0, @active, @uid);
        SELECT * FROM dbo.MessageTemplates WHERE Id = SCOPE_IDENTITY();
      `);

    await recordAuditLog({
      user: req.user,
      actionType: "CREATE_TEMPLATE",
      entityType: "MessageTemplate",
      entityId: ins.recordset[0].Id,
      summary: `Created template "${templateName}"`,
      ipAddress: req.ip,
    });

    res.json(ins.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateTemplate = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const id = Number(req.params.id);
    const {
      templateName,
      templateCategory,
      channel,
      messageContent,
      dltTemplateId,
      dltSenderId,
      isActive,
    } = req.body || {};

    const pool = await connectDB();
    const upd = await pool
      .request()
      .input("id", id)
      .input("name", templateName)
      .input("cat", templateCategory)
      .input("chan", channel)
      .input("content", messageContent)
      .input("dltId", dltTemplateId ?? null)
      .input("dltSender", dltSenderId ?? null)
      .input("active", isActive === undefined ? 1 : isActive ? 1 : 0)
      .query(`
        UPDATE dbo.MessageTemplates
        SET
          TemplateName = COALESCE(@name, TemplateName),
          TemplateCategory = COALESCE(@cat, TemplateCategory),
          Channel = COALESCE(@chan, Channel),
          MessageContent = COALESCE(@content, MessageContent),
          DltTemplateId = @dltId,
          DltSenderId = @dltSender,
          IsActive = @active,
          UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @id;
        SELECT * FROM dbo.MessageTemplates WHERE Id = @id;
      `);

    if (!upd.recordset?.length) {
      return res.status(404).json({ message: "Template not found" });
    }

    await recordAuditLog({
      user: req.user,
      actionType: "UPDATE_TEMPLATE",
      entityType: "MessageTemplate",
      entityId: id,
      summary: `Updated template #${id}`,
      ipAddress: req.ip,
    });

    res.json(upd.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteTemplate = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const id = Number(req.params.id);
    const pool = await connectDB();

    const check = await pool
      .request()
      .input("id", id)
      .query("SELECT IsSystem FROM dbo.MessageTemplates WHERE Id = @id");
    if (!check.recordset?.length) {
      return res.status(404).json({ message: "Template not found" });
    }

    if (check.recordset[0].IsSystem) {
      await pool
        .request()
        .input("id", id)
        .query("UPDATE dbo.MessageTemplates SET IsActive = 0, UpdatedAt = SYSUTCDATETIME() WHERE Id = @id");
      return res.json({ message: "System template deactivated" });
    }

    await pool
      .request()
      .input("id", id)
      .query("DELETE FROM dbo.MessageTemplates WHERE Id = @id");

    res.json({ message: "Template deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ============================================================================
 * 7. SMART QUEUE INSPECTOR, COMMUNICATION HISTORY & PREFERENCES (Part 11, 16, 17)
 * ============================================================================ */
exports.listQueueJobs = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const {
      status = "",
      channel = "",
      purpose = "",
      campaignId = "",
      studentId = "",
      search = "",
      dateFrom = "",
      dateTo = "",
      page = 1,
      pageSize = 30,
    } = req.query;

    const pool = await connectDB();
    const sqlReq = pool.request();

    const p = Math.max(1, Number(page) || 1);
    const ps = Math.min(100, Math.max(1, Number(pageSize) || 30));
    const offset = (p - 1) * ps;
    sqlReq.input("offset", offset).input("ps", ps);

    const clauses = [];
    if (status) {
      sqlReq.input("status", status);
      clauses.push("q.Status = @status");
    }
    if (channel) {
      sqlReq.input("chan", channel);
      clauses.push("q.Channel = @chan");
    }
    if (purpose) {
      sqlReq.input("purp", purpose);
      clauses.push("q.PurposeCategory = @purp");
    }
    if (campaignId && Number(campaignId)) {
      sqlReq.input("cid", Number(campaignId));
      clauses.push("q.CampaignId = @cid");
    }
    if (studentId && Number(studentId)) {
      sqlReq.input("sid", Number(studentId));
      clauses.push("q.StudentId = @sid");
    }
    if (dateFrom) {
      sqlReq.input("dFrom", new Date(dateFrom));
      clauses.push("q.CreatedAt >= @dFrom");
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      sqlReq.input("dTo", end);
      clauses.push("q.CreatedAt <= @dTo");
    }
    if (search && String(search).trim()) {
      sqlReq.input("q", `%${String(search).trim()}%`);
      clauses.push(`(
        q.RecipientName LIKE @q OR
        q.RegistrationNumber LIKE @q OR
        q.RecipientPhone LIKE @q OR
        q.NotificationEventId LIKE @q OR
        c.CampaignName LIKE @q
      )`);
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";

    const result = await sqlReq.query(`
      SELECT
        q.*,
        c.CampaignName,
        c.CampaignType,
        COUNT(*) OVER() AS TotalCount
      FROM dbo.NotificationQueue q
      LEFT JOIN dbo.Campaigns c ON c.Id = q.CampaignId
      ${whereSql}
      ORDER BY q.CreatedAt DESC, q.Id DESC
      OFFSET @offset ROWS FETCH NEXT @ps ROWS ONLY
    `);

    const rows = result.recordset || [];
    res.json({
      jobs: rows,
      page: p,
      pageSize: ps,
      total: rows[0]?.TotalCount ?? 0,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getJobLogs = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const pool = await connectDB();
    const resLogs = await pool
      .request()
      .input("nid", Number(req.params.id))
      .query(`
        SELECT *
        FROM dbo.NotificationLogs
        WHERE NotificationId = @nid
        ORDER BY AttemptNumber ASC
      `);
    res.json(resLogs.recordset || []);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.reconcileAmbiguousJobEndpoint = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const result = await reconcileAmbiguousJob(
      req.params.id,
      req.body || {},
      req.user
    );
    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getStudentCommunicationHistory = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const studentId = Number(req.params.studentId);

    // Enforce access control: student role can only inspect their own StudentId!
    if (req.user?.UserTypeId === 3 && Number(req.user.StudentId) !== studentId) {
      return res.status(403).json({ message: "Access denied to another student's communication history" });
    }

    const { channel = "", purpose = "", status = "", dateFrom = "", dateTo = "" } = req.query;
    const pool = await connectDB();
    const sqlReq = pool.request().input("sid", studentId);

    const clauses = ["q.StudentId = @sid"];
    if (channel) {
      sqlReq.input("chan", channel);
      clauses.push("q.Channel = @chan");
    }
    if (purpose) {
      sqlReq.input("purp", purpose);
      clauses.push("q.PurposeCategory = @purp");
    }
    if (status) {
      sqlReq.input("status", status);
      clauses.push("q.Status = @status");
    }
    if (dateFrom) {
      sqlReq.input("dFrom", new Date(dateFrom));
      clauses.push("q.CreatedAt >= @dFrom");
    }
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      sqlReq.input("dTo", end);
      clauses.push("q.CreatedAt <= @dTo");
    }

    const historyRes = await sqlReq.query(`
      SELECT
        q.Id,
        q.NotificationEventId,
        q.CampaignId,
        ISNULL(c.CampaignName, q.MessageTitle) AS CampaignName,
        q.PurposeCategory,
        q.RecipientType,
        q.RecipientName,
        q.RecipientPhone,
        q.Channel,
        q.Provider,
        q.MessageBody,
        q.Status,
        q.IsFallback,
        q.FallbackReason,
        q.RetryCount,
        q.ProviderMessageId,
        q.LastErrorCode,
        q.LastErrorMessage,
        q.CreatedAt,
        q.SentAt,
        q.DeliveredAt
      FROM dbo.NotificationQueue q
      LEFT JOIN dbo.Campaigns c ON c.Id = q.CampaignId
      WHERE ${clauses.join(" AND ")}
      ORDER BY q.CreatedAt DESC, q.Id DESC
    `);

    const prefsRes = await pool
      .request()
      .input("sid", studentId)
      .query("SELECT * FROM dbo.CommunicationPreferences WHERE StudentId = @sid");

    res.json({
      studentId,
      records: historyRes.recordset || [],
      preferences: prefsRes.recordset || [],
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.upsertCommunicationPreference = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const settings = await getSystemSettings();
    const {
      studentId = null,
      recipientType = RECIPIENT_TYPES.STUDENT,
      phoneNumber,
      smsConsent = true,
      whatsAppConsent = true,
      promotionalConsent = true,
      transactionalConsent = true,
      feeReminderConsent = true,
      optOutStatus = false,
      optOutReason = null,
      studentClassificationOverride = null,
      consentSource = "ADMIN_DASHBOARD",
    } = req.body || {};

    const norm = normalizePhoneNumber(
      phoneNumber,
      settings.general?.defaultCountryCode || "+91"
    );
    if (!norm.valid) {
      return res.status(400).json({ message: norm.reason || "Invalid phone number" });
    }

    const pool = await connectDB();
    await pool
      .request()
      .input("sid", studentId ? Number(studentId) : null)
      .input("rtype", recipientType)
      .input("phone", norm.normalized)
      .input("sms", smsConsent ? 1 : 0)
      .input("wa", whatsAppConsent ? 1 : 0)
      .input("promo", promotionalConsent ? 1 : 0)
      .input("txn", transactionalConsent ? 1 : 0)
      .input("fee", feeReminderConsent ? 1 : 0)
      .input("optOut", optOutStatus ? 1 : 0)
      .input("reason", optOutReason || null)
      .input("override", studentClassificationOverride || null)
      .input("source", consentSource)
      .input("uid", req.user?.UserId || null)
      .query(`
        MERGE dbo.CommunicationPreferences AS target
        USING (SELECT @phone AS PhoneNumber, @rtype AS RecipientType) AS src
        ON target.PhoneNumber = src.PhoneNumber AND target.RecipientType = src.RecipientType
        WHEN MATCHED THEN
          UPDATE SET
            StudentId = COALESCE(@sid, target.StudentId),
            SMSConsent = @sms,
            WhatsAppConsent = @wa,
            PromotionalConsent = @promo,
            TransactionalConsent = @txn,
            FeeReminderConsent = @fee,
            OptOutStatus = @optOut,
            OptOutReason = @reason,
            StudentClassificationOverride = @override,
            ConsentSource = @source,
            UpdatedBy = @uid,
            UpdatedAt = SYSUTCDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (
            StudentId, RecipientType, PhoneNumber, SMSConsent, WhatsAppConsent,
            PromotionalConsent, TransactionalConsent, FeeReminderConsent,
            OptOutStatus, OptOutReason, StudentClassificationOverride, ConsentSource, UpdatedBy
          )
          VALUES (
            @sid, @rtype, @phone, @sms, @wa,
            @promo, @txn, @fee,
            @optOut, @reason, @override, @source, @uid
          );
      `);

    await recordAuditLog({
      user: req.user,
      actionType: "UPDATE_COMM_PREFERENCE",
      entityType: "CommunicationPreferences",
      entityId: `${recipientType}:${norm.normalized}`,
      summary: `Updated consent/opt-out preferences for ${norm.normalized}`,
      details: req.body,
      ipAddress: req.ip,
    });

    res.json({ message: "Communication preference saved", phone: norm.normalized });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ============================================================================
 * 8. SETTINGS & CONFIGURATION (Part 4.7, Part 8.1, Part 9, Part 20)
 * ============================================================================ */
exports.getSettings = async (req, res) => {
  try {
    const settings = await getSystemSettings({ forceRefresh: true });
    res.json({
      settings,
      gatewayEnvSummary: {
        openwaConfigured: Boolean(process.env.OPENWA_BASE_URL),
        openwaBaseUrl: process.env.OPENWA_BASE_URL || null,
        openwaSessionName: process.env.OPENWA_SESSION_NAME || "default",
        textbeeConfigured: Boolean(process.env.TEXTBEE_DEVICE_ID && process.env.TEXTBEE_API_KEY),
        textbeeApiUrl: process.env.TEXTBEE_API_URL || "https://api.textbee.dev/api/v1",
        textbeeDeviceIdMasked: process.env.TEXTBEE_DEVICE_ID
          ? `${process.env.TEXTBEE_DEVICE_ID.slice(0, 4)}****${process.env.TEXTBEE_DEVICE_ID.slice(-4)}`
          : null,
      },
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.saveSettings = async (req, res) => {
  try {
    if (!(await assertSqlAvailable(res))) return;
    const updated = await updateSystemSettings(req.body || {}, req.user);
    res.json({ message: "Settings updated successfully", settings: updated });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
