/**
 * Shared CITN Notification Engine (Part 3.4, Part 4.2, Part 4.7, Part 5, Part 6, Part 7, Part 11, Part 12, Part 13, Part 16)
 *
 * Responsibilities:
 *  1. Transactional student registration notification job creation (4 jobs: Student WA, Student SMS, Parent WA, Parent SMS)
 *  2. 10-Step Campaign Preflight Readiness Checker (without sending real messages)
 *  3. Individual Messaging dispatch -> Campaign + Queue jobs
 *  4. Bulk, Festival, Event, Academic & Fee Reminder Campaign creation, scheduling, approval
 *  5. Live campaign controls: Start, Pause, Resume, Cancel Remaining, Retry Failed
 *  6. Automatic Fallback Evaluator (links fallback job via shared NotificationEventId, checks consent & purpose matrix, prevents duplicates)
 *  7. Crash recovery & SQL Server reconnection reconciliation
 */

const crypto = require("crypto");
const mssql = require("mssql");
const { connectDB } = require("../../config/db");
const {
  CHANNELS,
  PROVIDERS,
  RECIPIENT_TYPES,
  COMPONENT_IDS,
  CONNECTION_STATES,
  JOB_STATUSES,
  CAMPAIGN_STATES,
  PURPOSE_CATEGORIES,
  ELIGIBILITY_STATUSES,
} = require("./constants");
const {
  normalizePhoneNumber,
  renderMessageTemplate,
  calculateSmsSegments,
} = require("./phoneAndSmsUtils");
const {
  checkAllConnections,
  checkSqlServerHealth,
} = require("./connectionHealthManager");
const { getProviderAdapter } = require("./providers");
const {
  estimateCampaignDuration,
  estimateLiveCampaignProgress,
} = require("./timeEstimationEngine");
const { getSystemSettings, recordAuditLog } = require("./settingsService");
const {
  evaluateAudienceAndPreview,
  evaluateFeeReminderEligibility,
  checkConsentForChannel,
  resolveParentTargets,
  buildStudentVariables,
} = require("./recipientEligibilityEngine");

function makeEventId(prefix = "evt") {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(5).toString("hex")}`;
}

/**
 * Determines whether automatic fallback is permitted for a given purpose + primary channel
 * according to Admin Fallback Matrix settings (Part 4.7).
 */
function resolveFallbackPolicy(primaryChannel, purposeCategory, settings) {
  const fm = settings?.fallbackMatrix || {};
  const purposeRule = fm.allowedPurposes?.[purposeCategory] || {
    whatsappToSms: false,
    smsToWhatsapp: false,
  };

  if (primaryChannel === CHANNELS.WHATSAPP) {
    const enabled =
      Boolean(fm.enableSmsFallbackOnWhatsAppFailure) &&
      Boolean(purposeRule.whatsappToSms) &&
      !fm.requireAdminApprovalForFallback;
    return {
      fallbackAllowed: enabled,
      fallbackChannel: enabled ? CHANNELS.SMS : null,
      fallbackProvider: enabled ? PROVIDERS.TEXTBEE : null,
      fallbackDelaySec: Number(fm.fallbackDelaySec) || 30,
    };
  }

  if (primaryChannel === CHANNELS.SMS) {
    const enabled =
      Boolean(fm.enableWhatsAppFallbackOnSmsFailure) &&
      Boolean(purposeRule.smsToWhatsapp) &&
      !fm.requireAdminApprovalForFallback;
    return {
      fallbackAllowed: enabled,
      fallbackChannel: enabled ? CHANNELS.WHATSAPP : null,
      fallbackProvider: enabled ? PROVIDERS.OPENWA : null,
      fallbackDelaySec: Number(fm.fallbackDelaySec) || 30,
    };
  }

  return { fallbackAllowed: false, fallbackChannel: null, fallbackProvider: null, fallbackDelaySec: 30 };
}

/**
 * Inserts a single NotificationQueue job idempotently (ignores or returns existing if IdempotencyKey already exists).
 * Supports running inside an active `mssql.Transaction` OR against `pool`.
 */
async function enqueueJobIdempotent(txOrPool, job) {
  const req = new mssql.Request(txOrPool);
  req
    .input("eventId", job.notificationEventId)
    .input("parentId", job.parentJobId || null)
    .input("isFallback", job.isFallback ? 1 : 0)
    .input("fallbackReason", job.fallbackReason || null)
    .input("campaignId", job.campaignId || null)
    .input("feeRunId", job.feeReminderRunId || null)
    .input("studentId", job.studentId || null)
    .input("courseId", job.courseId || null)
    .input("regNo", job.registrationNumber || null)
    .input("recipType", job.recipientType)
    .input("recipName", job.recipientName || null)
    .input("recipPhone", job.recipientPhone)
    .input("purpose", job.purposeCategory || PURPOSE_CATEGORIES.TRANSACTIONAL)
    .input("channel", job.channel)
    .input("provider", job.provider)
    .input("tplId", job.messageTemplateId || null)
    .input("title", job.messageTitle || null)
    .input("body", job.messageBody)
    .input("fbAllowed", job.fallbackAllowed ? 1 : 0)
    .input("fbChannel", job.fallbackChannel || null)
    .input("fbBody", job.fallbackMessageBody || null)
    .input("expectedPending", job.expectedPendingAmount ?? null)
    .input("status", job.status || JOB_STATUSES.PENDING)
    .input("priority", job.priority ?? 5)
    .input("scheduledAt", job.scheduledAt ? new Date(job.scheduledAt) : null)
    .input("maxRetries", job.maxRetries ?? 3)
    .input("nextRetryAt", job.nextRetryAt ? new Date(job.nextRetryAt) : null)
    .input("idemKey", job.idempotencyKey)
    .input("createdBy", job.createdBy || null);

  const res = await req.query(`
    IF NOT EXISTS (SELECT 1 FROM dbo.NotificationQueue WHERE IdempotencyKey = @idemKey)
    BEGIN
      INSERT INTO dbo.NotificationQueue (
        NotificationEventId, ParentJobId, IsFallback, FallbackReason,
        CampaignId, FeeReminderRunId, StudentId, CourseId, RegistrationNumber,
        RecipientType, RecipientName, RecipientPhone, PurposeCategory,
        Channel, Provider, MessageTemplateId, MessageTitle, MessageBody,
        FallbackAllowed, FallbackChannel, FallbackMessageBody, ExpectedPendingAmount,
        Status, Priority, ScheduledAt, MaxRetries, NextRetryAt,
        IdempotencyKey, CreatedBy
      )
      VALUES (
        @eventId, @parentId, @isFallback, @fallbackReason,
        @campaignId, @feeRunId, @studentId, @courseId, @regNo,
        @recipType, @recipName, @recipPhone, @purpose,
        @channel, @provider, @tplId, @title, @body,
        @fbAllowed, @fbChannel, @fbBody, @expectedPending,
        @status, @priority, @scheduledAt, @maxRetries, @nextRetryAt,
        @idemKey, @createdBy
      );
      SELECT CAST(SCOPE_IDENTITY() AS BIGINT) AS Id, 1 AS Inserted;
    END
    ELSE
    BEGIN
      SELECT Id, 0 AS Inserted FROM dbo.NotificationQueue WHERE IdempotencyKey = @idemKey;
    END
  `);

  return res.recordset?.[0] || { Id: null, Inserted: 0 };
}

/**
 * PART 5 — Transactional Student Registration Notification Creator
 * Called INSIDE the same SQL Server transaction as `StudentRegistration` + `UserDetail`!
 *
 * Creates up to 4 notification jobs:
 *   1. Student WhatsApp
 *   2. Student SMS
 *   3. Parent WhatsApp
 *   4. Parent SMS
 *
 * When both WhatsApp and SMS are already queued for the same recipient, `FallbackAllowed = 0`
 * so a WhatsApp outage does NOT send a duplicate 2nd SMS to the same person! When only one
 * primary channel is enabled in registration settings, fallback is enabled per fallback matrix.
 */
async function enqueueRegistrationNotificationsInTransaction(
  txOrPool,
  {
    studentId,
    registrationNumber,
    studentFirstName,
    studentLastName,
    contactNo,
    fathersName,
    fathersMobileNo,
    mothersName,
    mothersMobileNo,
    createdBy = null,
    channelOverrides = null,
  }
) {
  // Hard switch. Registration confirmations are off unless REGISTRATION_AUTO_SEND=true.
  // Checked before any DB access, so no job row is written while it is off.
  if (process.env.REGISTRATION_AUTO_SEND !== "true") {
    return { queuedCount: 0, jobs: [], skipped: "REGISTRATION_AUTO_SEND_OFF" };
  }

  const settings = await getSystemSettings();
  const regCfg = {
    ...settings.registrationAutomation,
    ...(channelOverrides || {}),
  };

  if (!regCfg.enabled) {
    return { queuedCount: 0, jobs: [] };
  }

  // Load Registration Confirmation templates (WhatsApp & SMS) within transaction
  const tplReq = new mssql.Request(txOrPool);
  const tplRes = await tplReq.query(`
    SELECT Id, TemplateCode, Channel, MessageContent
    FROM dbo.MessageTemplates
    WHERE TemplateCode IN ('REG_CONFIRM_WA', 'REG_CONFIRM_SMS') AND IsActive = 1
  `);
  const tplMap = new Map((tplRes.recordset || []).map((t) => [t.TemplateCode, t]));

  const defaultWaTpl =
    tplMap.get("REG_CONFIRM_WA")?.MessageContent ||
    "Hello!\n\nYour registration at CITN Institute has been successfully completed.\n\nStudent Name: {{studentName}}\n\nRegistration Number: {{registrationNumber}}\n\nPlease keep your registration number for future reference.\n\nThank you,\nCITN Institute.";
  const defaultSmsTpl =
    tplMap.get("REG_CONFIRM_SMS")?.MessageContent ||
    "Hello! Your registration at CITN Institute has been successfully completed. Student Name: {{studentName}}, Registration Number: {{registrationNumber}}. Please keep your registration number for future reference. Thank you, CITN Institute.";

  const studentFullName = [studentFirstName, studentLastName].filter(Boolean).join(" ").trim();
  const vars = {
    studentName: studentFullName,
    registrationNumber,
    parentName: fathersName || mothersName || "Parent/Guardian",
    instituteName: settings.general?.instituteName || "CITN Institute",
    adminContact: settings.general?.adminContact || "+91-8700971745",
  };

  const renderedWa = renderMessageTemplate(defaultWaTpl, vars).rendered;
  const renderedSms = renderMessageTemplate(defaultSmsTpl, vars).rendered;

  const countryCode = settings.general?.defaultCountryCode || "+91";
  const stuNorm = normalizePhoneNumber(contactNo, countryCode);
  const parTargets = resolveParentTargets(
    {
      StudentFirstName: studentFirstName,
      FathersName: fathersName,
      FathersMobileNo: fathersMobileNo,
      MothersName: mothersName,
      MothersMobileNo: mothersMobileNo,
    },
    regCfg.parentContactPreference || "FATHER_THEN_MOTHER",
    countryCode
  );

  // Check consent preferences if any exist for these numbers
  const prefReq = new mssql.Request(txOrPool);
  const prefRes = await prefReq.query(`
    SELECT RecipientType, PhoneNumber, SMSConsent, WhatsAppConsent, TransactionalConsent, OptOutStatus, OptOutReason
    FROM dbo.CommunicationPreferences
  `);
  const prefMap = new Map(
    (prefRes.recordset || []).map((r) => [`${r.RecipientType}:${r.PhoneNumber}`, r])
  );

  const createdJobs = [];

  // 1 & 2: Student WhatsApp + Student SMS
  if (stuNorm.valid) {
    const stuEventId = `reg_stu_${studentId}`;
    const stuPref = prefMap.get(`STUDENT:${stuNorm.normalized}`);
    const bothStuChannels = Boolean(regCfg.sendStudentWhatsApp && regCfg.sendStudentSMS);

    if (regCfg.sendStudentWhatsApp) {
      const consent = checkConsentForChannel({
        prefRow: stuPref,
        channel: CHANNELS.WHATSAPP,
        purposeCategory: PURPOSE_CATEGORIES.REGISTRATION,
      });
      if (consent.allowed) {
        const fb = bothStuChannels
          ? { fallbackAllowed: false, fallbackChannel: null }
          : resolveFallbackPolicy(CHANNELS.WHATSAPP, PURPOSE_CATEGORIES.REGISTRATION, settings);

        const ins = await enqueueJobIdempotent(txOrPool, {
          notificationEventId: stuEventId,
          studentId,
          registrationNumber,
          recipientType: RECIPIENT_TYPES.STUDENT,
          recipientName: studentFullName,
          recipientPhone: stuNorm.normalized,
          purposeCategory: PURPOSE_CATEGORIES.REGISTRATION,
          channel: CHANNELS.WHATSAPP,
          provider: PROVIDERS.OPENWA,
          messageTemplateId: tplMap.get("REG_CONFIRM_WA")?.Id || null,
          messageTitle: "Registration Confirmation",
          messageBody: renderedWa,
          fallbackAllowed: fb.fallbackAllowed,
          fallbackChannel: fb.fallbackChannel,
          fallbackMessageBody: fb.fallbackAllowed ? renderedSms : null,
          priority: 10, // Highest priority for transactional registration
          maxRetries: Number(settings.whatsappRateLimit?.maxRetries) || 3,
          idempotencyKey: `REG:${registrationNumber}:STUDENT:WHATSAPP:${stuNorm.normalized}`,
          createdBy,
        });
        if (ins.Inserted) createdJobs.push({ id: ins.Id, recipientType: "STUDENT", channel: "WHATSAPP" });
      }
    }

    if (regCfg.sendStudentSMS) {
      const consent = checkConsentForChannel({
        prefRow: stuPref,
        channel: CHANNELS.SMS,
        purposeCategory: PURPOSE_CATEGORIES.REGISTRATION,
      });
      if (consent.allowed) {
        const fb = bothStuChannels
          ? { fallbackAllowed: false, fallbackChannel: null }
          : resolveFallbackPolicy(CHANNELS.SMS, PURPOSE_CATEGORIES.REGISTRATION, settings);

        const ins = await enqueueJobIdempotent(txOrPool, {
          notificationEventId: stuEventId,
          studentId,
          registrationNumber,
          recipientType: RECIPIENT_TYPES.STUDENT,
          recipientName: studentFullName,
          recipientPhone: stuNorm.normalized,
          purposeCategory: PURPOSE_CATEGORIES.REGISTRATION,
          channel: CHANNELS.SMS,
          provider: PROVIDERS.TEXTBEE,
          messageTemplateId: tplMap.get("REG_CONFIRM_SMS")?.Id || null,
          messageTitle: "Registration Confirmation",
          messageBody: renderedSms,
          fallbackAllowed: fb.fallbackAllowed,
          fallbackChannel: fb.fallbackChannel,
          fallbackMessageBody: fb.fallbackAllowed ? renderedWa : null,
          priority: 10,
          maxRetries: Number(settings.smsRateLimit?.maxRetries) || 3,
          idempotencyKey: `REG:${registrationNumber}:STUDENT:SMS:${stuNorm.normalized}`,
          createdBy,
        });
        if (ins.Inserted) createdJobs.push({ id: ins.Id, recipientType: "STUDENT", channel: "SMS" });
      }
    }
  }

  // 3 & 4: Parent WhatsApp + Parent SMS
  for (const par of parTargets) {
    if (!par.valid) continue;

    const parEventId = `reg_par_${studentId}_${par.phone.replace(/\D/g, "")}`;
    const parPref = prefMap.get(`PARENT:${par.phone}`);
    const bothParChannels = Boolean(regCfg.sendParentWhatsApp && regCfg.sendParentSMS);

    if (regCfg.sendParentWhatsApp) {
      const consent = checkConsentForChannel({
        prefRow: parPref,
        channel: CHANNELS.WHATSAPP,
        purposeCategory: PURPOSE_CATEGORIES.REGISTRATION,
      });
      if (consent.allowed) {
        const fb = bothParChannels
          ? { fallbackAllowed: false, fallbackChannel: null }
          : resolveFallbackPolicy(CHANNELS.WHATSAPP, PURPOSE_CATEGORIES.REGISTRATION, settings);

        const ins = await enqueueJobIdempotent(txOrPool, {
          notificationEventId: parEventId,
          studentId,
          registrationNumber,
          recipientType: RECIPIENT_TYPES.PARENT,
          recipientName: par.name,
          recipientPhone: par.phone,
          purposeCategory: PURPOSE_CATEGORIES.REGISTRATION,
          channel: CHANNELS.WHATSAPP,
          provider: PROVIDERS.OPENWA,
          messageTemplateId: tplMap.get("REG_CONFIRM_WA")?.Id || null,
          messageTitle: "Registration Confirmation (Parent)",
          messageBody: renderedWa,
          fallbackAllowed: fb.fallbackAllowed,
          fallbackChannel: fb.fallbackChannel,
          fallbackMessageBody: fb.fallbackAllowed ? renderedSms : null,
          priority: 10,
          maxRetries: Number(settings.whatsappRateLimit?.maxRetries) || 3,
          idempotencyKey: `REG:${registrationNumber}:PARENT:WHATSAPP:${par.phone}`,
          createdBy,
        });
        if (ins.Inserted) createdJobs.push({ id: ins.Id, recipientType: "PARENT", channel: "WHATSAPP" });
      }
    }

    if (regCfg.sendParentSMS) {
      const consent = checkConsentForChannel({
        prefRow: parPref,
        channel: CHANNELS.SMS,
        purposeCategory: PURPOSE_CATEGORIES.REGISTRATION,
      });
      if (consent.allowed) {
        const fb = bothParChannels
          ? { fallbackAllowed: false, fallbackChannel: null }
          : resolveFallbackPolicy(CHANNELS.SMS, PURPOSE_CATEGORIES.REGISTRATION, settings);

        const ins = await enqueueJobIdempotent(txOrPool, {
          notificationEventId: parEventId,
          studentId,
          registrationNumber,
          recipientType: RECIPIENT_TYPES.PARENT,
          recipientName: par.name,
          recipientPhone: par.phone,
          purposeCategory: PURPOSE_CATEGORIES.REGISTRATION,
          channel: CHANNELS.SMS,
          provider: PROVIDERS.TEXTBEE,
          messageTemplateId: tplMap.get("REG_CONFIRM_SMS")?.Id || null,
          messageTitle: "Registration Confirmation (Parent)",
          messageBody: renderedSms,
          fallbackAllowed: fb.fallbackAllowed,
          fallbackChannel: fb.fallbackChannel,
          fallbackMessageBody: fb.fallbackAllowed ? renderedWa : null,
          priority: 10,
          maxRetries: Number(settings.smsRateLimit?.maxRetries) || 3,
          idempotencyKey: `REG:${registrationNumber}:PARENT:SMS:${par.phone}`,
          createdBy,
        });
        if (ins.Inserted) createdJobs.push({ id: ins.Id, recipientType: "PARENT", channel: "SMS" });
      }
    }
  }

  return {
    queuedCount: createdJobs.length,
    jobs: createdJobs,
  };
}

/**
 * PART 4.2 — 10-Step Campaign Preflight Verification
 * Verifies SQL Server, Worker, Selected Providers, Auth/Config, Provider Operational Status,
 * Recipients & Consent, Counts, Estimated Duration, and produces a Readiness Report.
 * NEVER sends test messages to recipients.
 */
async function runCampaignPreflight({
  channelMode = CHANNELS.BOTH,
  audienceParams = {},
  whatsappRateLimitOverride = null,
  smsRateLimitOverride = null,
  allowDegradedFallback = true,
  allowQueuedWithoutActiveWorker = false,
}) {
  const settings = await getSystemSettings();
  const health = await checkAllConnections(settings);

  const steps = [];
  const sqlComp = health.components[COMPONENT_IDS.SQL_SERVER];
  const workerComp = health.components[COMPONENT_IDS.WORKER];
  const waComp = health.components[COMPONENT_IDS.OPENWA];
  const smsComp = health.components[COMPONENT_IDS.TEXTBEE];

  // STEP 1: SQL Server connectivity
  const sqlOk = sqlComp.status === CONNECTION_STATES.CONNECTED;
  steps.push({
    step: 1,
    name: "SQL Server Connectivity",
    passed: sqlOk,
    blocking: true,
    status: sqlComp.status,
    detail: sqlOk
      ? `SQL Server connected (${sqlComp.responseTimeMs ?? 1}ms)`
      : sqlComp.errorMessage || "SQL Server is unreachable",
  });

  if (!sqlOk) {
    return {
      ready: false,
      canScheduleOrQueue: false,
      blockingErrors: ["Microsoft SQL Server is unavailable. Campaign operations are blocked."],
      steps,
      health,
      recipientSummary: null,
      timeEstimate: null,
    };
  }

  // STEP 2: Notification Worker health
  const workerOk = workerComp.status === CONNECTION_STATES.CONNECTED;
  steps.push({
    step: 2,
    name: "Notification Worker Health",
    passed: workerOk || allowQueuedWithoutActiveWorker,
    warning: !workerOk,
    blocking: !allowQueuedWithoutActiveWorker,
    status: workerComp.status,
    detail: workerOk
      ? `Worker active (PID ${workerComp.workerPid || "N/A"})`
      : workerComp.errorMessage || "Notification worker heartbeat not detected",
  });

  // STEP 3 & 4 & 5: Provider selection, configuration/auth, and operational check
  const needWa = channelMode === CHANNELS.WHATSAPP || channelMode === CHANNELS.BOTH;
  const needSms = channelMode === CHANNELS.SMS || channelMode === CHANNELS.BOTH;

  const waAdapter = getProviderAdapter(PROVIDERS.OPENWA);
  const smsAdapter = getProviderAdapter(PROVIDERS.TEXTBEE);

  const configOk =
    (!needWa || waAdapter.isConfigured()) && (!needSms || smsAdapter.isConfigured());
  const authFailed =
    (needWa && waComp.status === CONNECTION_STATES.AUTHENTICATION_ERROR) ||
    (needSms && smsComp.status === CONNECTION_STATES.AUTHENTICATION_ERROR);

  steps.push({
    step: 3,
    name: "Messaging Provider Selection",
    passed: needWa || needSms,
    blocking: true,
    detail: `Selected channel mode: ${channelMode}`,
  });

  steps.push({
    step: 4,
    name: "Provider Authentication & Configuration",
    passed: configOk && !authFailed,
    blocking: authFailed,
    warning: !configOk,
    detail: authFailed
      ? "Provider rejected API/session authentication"
      : configOk
      ? "Provider credentials & endpoints configured"
      : "One or more selected gateway environment variables are not configured",
  });

  const waOperational = waComp.status === CONNECTION_STATES.CONNECTED;
  const smsOperational = smsComp.status === CONNECTION_STATES.CONNECTED;
  const fallbackPolicyWa = resolveFallbackPolicy(
    CHANNELS.WHATSAPP,
    audienceParams.purposeCategory || PURPOSE_CATEGORIES.ACADEMIC,
    settings
  );
  const fallbackPolicySms = resolveFallbackPolicy(
    CHANNELS.SMS,
    audienceParams.purposeCategory || PURPOSE_CATEGORIES.ACADEMIC,
    settings
  );

  let providerOperational = true;
  let operationalDetail = "Selected gateways operational";

  if (needWa && needSms) {
    providerOperational = waOperational || smsOperational;
    operationalDetail =
      waOperational && smsOperational
        ? "Both OpenWA and TextBee are operational"
        : waOperational
        ? "OpenWA operational; TextBee offline (SMS jobs will wait or fallback)"
        : smsOperational
        ? "TextBee operational; OpenWA offline (WhatsApp jobs will wait or fallback)"
        : "Both OpenWA and TextBee gateways are currently offline";
  } else if (needWa) {
    providerOperational =
      waOperational || (allowDegradedFallback && fallbackPolicyWa.fallbackAllowed && smsOperational);
    operationalDetail = waOperational
      ? "OpenWA WhatsApp gateway is operational"
      : providerOperational
      ? "OpenWA offline, but automatic SMS fallback via TextBee is available"
      : waComp.errorMessage || "OpenWA WhatsApp gateway is unavailable";
  } else if (needSms) {
    providerOperational =
      smsOperational || (allowDegradedFallback && fallbackPolicySms.fallbackAllowed && waOperational);
    operationalDetail = smsOperational
      ? "TextBee SMS gateway is operational"
      : providerOperational
      ? "TextBee offline, but automatic WhatsApp fallback via OpenWA is available"
      : smsComp.errorMessage || "TextBee SMS gateway is unavailable";
  }

  steps.push({
    step: 5,
    name: "Provider Operational Readiness",
    passed: providerOperational,
    blocking: true,
    detail: operationalDetail,
  });

  // STEP 6 & 7: Recipient & consent evaluation + counts
  const preview = await evaluateAudienceAndPreview({
    ...audienceParams,
    channelMode,
    settings,
  });

  const hasEligible = preview.summary.eligibleRecipients > 0;
  steps.push({
    step: 6,
    name: "Recipients & Consent Availability",
    passed: hasEligible,
    blocking: true,
    detail: hasEligible
      ? `Verified consent & phone numbers for ${preview.summary.eligibleRecipients} recipient target(s)`
      : "Zero eligible recipients after phone validation, opt-out, and consent checks",
  });

  steps.push({
    step: 7,
    name: "Recipient & Job Count Verification",
    passed: preview.summary.whatsappEligibleJobs + preview.summary.smsEligibleJobs > 0,
    blocking: true,
    detail: `${preview.summary.whatsappEligibleJobs} WhatsApp job(s), ${preview.summary.smsEligibleJobs} SMS job(s), ${preview.summary.excludedRecipients} excluded`,
  });

  // STEP 8: Estimated sending duration
  const waRate = { ...settings.whatsappRateLimit, ...(whatsappRateLimitOverride || {}) };
  const smsRate = { ...settings.smsRateLimit, ...(smsRateLimitOverride || {}) };
  const timeEstimate = estimateCampaignDuration({
    totalRecipients: preview.summary.eligibleRecipients,
    whatsappJobs: preview.summary.whatsappEligibleJobs,
    smsJobs: preview.summary.smsEligibleJobs,
    excludedCount: preview.summary.excludedRecipients,
    whatsappRateLimit: waRate,
    smsRateLimit: smsRate,
    parallelChannels: true,
  });

  const withinCampaignCap =
    preview.summary.whatsappEligibleJobs <= (Number(waRate.maxCampaignSize) || 10000) &&
    preview.summary.smsEligibleJobs <= (Number(smsRate.maxCampaignSize) || 10000);

  steps.push({
    step: 8,
    name: "Sending Duration & Campaign Cap Check",
    passed: withinCampaignCap,
    blocking: true,
    detail: withinCampaignCap
      ? `Estimated completion: ~${timeEstimate.estimatedCompletionFormatted}`
      : `Exceeds configured maximum campaign size limit (WA max ${waRate.maxCampaignSize}, SMS max ${smsRate.maxCampaignSize})`,
  });

  // STEP 9 & 10: Readiness summary & execution gate
  const blockingFailures = steps.filter((s) => s.blocking && !s.passed);
  const readyForImmediateExecution = blockingFailures.length === 0;
  // Scheduled or draft/queued campaigns only require SQL + valid recipients + cap
  const canScheduleOrQueue =
    sqlOk && hasEligible && withinCampaignCap && !authFailed;

  steps.push({
    step: 9,
    name: "Campaign Readiness Report Generated",
    passed: true,
    blocking: false,
    detail: readyForImmediateExecution
      ? "All preflight checks passed"
      : `${blockingFailures.length} blocking issue(s) require attention before live dispatch`,
  });

  steps.push({
    step: 10,
    name: "Execution Gate Authorization",
    passed: readyForImmediateExecution,
    blocking: true,
    detail: readyForImmediateExecution
      ? "Authorized to start campaign execution"
      : "Immediate start gated until blocking checks pass (can save as Draft/Scheduled)",
  });

  return {
    ready: readyForImmediateExecution,
    canScheduleOrQueue,
    blockingErrors: blockingFailures.map((f) => `${f.name}: ${f.detail}`),
    steps,
    health,
    recipientSummary: preview.summary,
    recipientsPreview: preview.recipients.slice(0, 200),
    timeEstimate,
  };
}

/**
 * Creates a Campaign + CampaignRecipients + NotificationQueue jobs atomically inside
 * a SQL Server transaction (used by Individual Messaging, Bulk Messaging, Festival/Event/Academic
 * Campaigns, and Approved Fee Reminder Runs).
 */
async function createAndQueueCampaign({
  campaignName,
  campaignType = "BULK",
  purposeCategory = PURPOSE_CATEGORIES.ACADEMIC,
  description = null,
  channelMode = CHANNELS.BOTH,
  audienceParams = {},
  whatsappTemplateId = null,
  smsTemplateId = null,
  whatsappMessageBody = "",
  smsMessageBody = "",
  messageTitle = null,
  rateLimitConfiguration = null,
  fallbackConfiguration = null,
  scheduledAt = null,
  timezone = "Asia/Kolkata",
  saveAsDraft = false,
  requiresApproval = false,
  autoApprove = true,
  feeReminderRunId = null,
  preEvaluatedRecipients = null, // Optional pre-verified recipient list (e.g. from FeeReminderRun)
  idempotencyKey = null,
  skipLiveGatewayGate = false,
  user = null,
  ipAddress = null,
}) {
  // Verify SQL Server health first (Part 4.3: block creation when SQL Server is offline)
  const settings = await getSystemSettings();
  const sqlHealth = await checkSqlServerHealth(settings.circuitBreaker);
  if (sqlHealth.status !== CONNECTION_STATES.CONNECTED) {
    const err = new Error(
      sqlHealth.errorMessage || "Microsoft SQL Server is unavailable. Campaign creation stopped."
    );
    err.status = 503;
    err.code = "SQL_SERVER_UNAVAILABLE";
    throw err;
  }

  const pool = await connectDB();

  // Duplicate campaign prevention via IdempotencyKey (Part 16 & Part 21 #16)
  if (idempotencyKey) {
    const existing = await pool
      .request()
      .input("idem", idempotencyKey)
      .query("SELECT * FROM dbo.Campaigns WHERE IdempotencyKey = @idem");
    if (existing.recordset?.length > 0) {
      return {
        campaign: existing.recordset[0],
        deduplicated: true,
        queuedJobs: 0,
      };
    }
  }

  const wantWa = channelMode === CHANNELS.WHATSAPP || channelMode === CHANNELS.BOTH;
  const wantSms = channelMode === CHANNELS.SMS || channelMode === CHANNELS.BOTH;

  if (wantWa && !String(whatsappMessageBody || "").trim()) {
    const err = new Error("WhatsApp message content is required when WhatsApp channel is selected");
    err.status = 400;
    throw err;
  }
  if (wantSms && !String(smsMessageBody || "").trim()) {
    const err = new Error("SMS message content is required when SMS channel is selected");
    err.status = 400;
    throw err;
  }

  // Evaluate recipients if not pre-supplied
  const evaluation = preEvaluatedRecipients || (await evaluateAudienceAndPreview({
    ...audienceParams,
    channelMode,
    purposeCategory,
    settings,
  }));

  const eligibleList = evaluation.recipients.filter(
    (r) => r.eligibilityStatus === ELIGIBILITY_STATUSES.ELIGIBLE
  );

  if (!saveAsDraft && eligibleList.length === 0) {
    const err = new Error("No eligible recipients matched after phone, consent, and exclusion checks");
    err.status = 400;
    throw err;
  }

  // Validate template placeholders against every eligible recipient BEFORE creating jobs (Part 14)
  for (const r of eligibleList) {
    if (r.selectedChannels.includes(CHANNELS.WHATSAPP)) {
      const check = renderMessageTemplate(whatsappMessageBody, r.variables || {});
      if (!check.isValid) {
        const err = new Error(
          `Missing template variable(s) [${check.missingPlaceholders.join(", ")}] for recipient ${
            r.recipientName || r.phoneNumber
          }`
        );
        err.status = 400;
        throw err;
      }
    }
    if (r.selectedChannels.includes(CHANNELS.SMS)) {
      const check = renderMessageTemplate(smsMessageBody, r.variables || {});
      if (!check.isValid) {
        const err = new Error(
          `Missing SMS template variable(s) [${check.missingPlaceholders.join(", ")}] for recipient ${
            r.recipientName || r.phoneNumber
          }`
        );
        err.status = 400;
        throw err;
      }
    }
  }

  // Run live gateway preflight if immediate execution is requested
  const isScheduledFuture =
    scheduledAt && new Date(scheduledAt).getTime() > Date.now() + 5000;

  let preflightReport = null;
  if (!saveAsDraft && !isScheduledFuture && !skipLiveGatewayGate) {
    const health = await checkAllConnections(settings);
    const waOk = health.components[COMPONENT_IDS.OPENWA]?.status === CONNECTION_STATES.CONNECTED;
    const smsOk = health.components[COMPONENT_IDS.TEXTBEE]?.status === CONNECTION_STATES.CONNECTED;
    const fbWa = resolveFallbackPolicy(CHANNELS.WHATSAPP, purposeCategory, settings);
    const fbSms = resolveFallbackPolicy(CHANNELS.SMS, purposeCategory, settings);

    const canProceed =
      (wantWa && wantSms && (waOk || smsOk)) ||
      (wantWa && !wantSms && (waOk || (fbWa.fallbackAllowed && smsOk))) ||
      (wantSms && !wantWa && (smsOk || (fbSms.fallbackAllowed && waOk)));

    preflightReport = health;
    if (!canProceed) {
      const err = new Error(
        "Selected messaging gateway(s) failed preflight health check. Verify OpenWA/TextBee connection or schedule/draft the campaign."
      );
      err.status = 503;
      err.code = "GATEWAY_PREFLIGHT_FAILED";
      err.health = health;
      throw err;
    }
  }

  const waRate = { ...settings.whatsappRateLimit, ...(rateLimitConfiguration?.whatsapp || {}) };
  const smsRate = { ...settings.smsRateLimit, ...(rateLimitConfiguration?.sms || {}) };
  const estimate = estimateCampaignDuration({
    totalRecipients: evaluation.summary.eligibleRecipients,
    whatsappJobs: evaluation.summary.whatsappEligibleJobs,
    smsJobs: evaluation.summary.smsEligibleJobs,
    excludedCount: evaluation.summary.excludedRecipients,
    whatsappRateLimit: waRate,
    smsRateLimit: smsRate,
  });

  const needsAdminApproval = Boolean(requiresApproval && !autoApprove);
  let initialStatus = CAMPAIGN_STATES.QUEUED;
  if (saveAsDraft) initialStatus = CAMPAIGN_STATES.DRAFT;
  else if (needsAdminApproval) initialStatus = CAMPAIGN_STATES.READY;
  else if (isScheduledFuture) initialStatus = CAMPAIGN_STATES.SCHEDULED;

  const shouldCreateQueueJobsNow =
    initialStatus === CAMPAIGN_STATES.QUEUED || initialStatus === CAMPAIGN_STATES.SCHEDULED;

  const tx = new mssql.Transaction(pool);
  await tx.begin();

  try {
    const campReq = new mssql.Request(tx);
    const campInsert = await campReq
      .input("name", campaignName)
      .input("type", campaignType)
      .input("purpose", purposeCategory)
      .input("desc", description)
      .input("status", initialStatus)
      .input("chanMode", channelMode)
      .input("chanCfg", JSON.stringify({ channelMode }))
      .input("recipCfg", JSON.stringify(audienceParams))
      .input("rateCfg", JSON.stringify({ whatsapp: waRate, sms: smsRate }))
      .input("fbCfg", JSON.stringify(fallbackConfiguration || settings.fallbackMatrix))
      .input("waTpl", whatsappTemplateId)
      .input("smsTpl", smsTemplateId)
      .input("waBody", whatsappMessageBody || null)
      .input("smsBody", smsMessageBody || null)
      .input("tz", timezone || "Asia/Kolkata")
      .input("schedAt", scheduledAt ? new Date(scheduledAt) : null)
      .input("reqApp", requiresApproval ? 1 : 0)
      .input("appBy", autoApprove && user?.UserId ? user.UserId : null)
      .input("appAt", autoApprove ? new Date() : null)
      .input("initEst", estimate.estimatedCompletionSeconds)
      .input("matched", evaluation.summary.totalMatchedRecords)
      .input("eligible", evaluation.summary.eligibleRecipients)
      .input("excluded", evaluation.summary.excludedRecipients)
      .input("review", evaluation.summary.needsVerification || 0)
      .input(
        "totalJobs",
        shouldCreateQueueJobsNow
          ? evaluation.summary.whatsappEligibleJobs + evaluation.summary.smsEligibleJobs
          : 0
      )
      .input("preflight", preflightReport ? JSON.stringify(preflightReport) : null)
      .input("idem", idempotencyKey || null)
      .input("createdBy", user?.UserId || null)
      .query(`
        INSERT INTO dbo.Campaigns (
          CampaignName, CampaignType, PurposeCategory, Description, Status, ChannelMode,
          ChannelConfiguration, RecipientConfiguration, RateLimitConfiguration, FallbackConfiguration,
          WhatsAppTemplateId, SmsTemplateId, WhatsAppMessageBody, SmsMessageBody,
          Timezone, ScheduledAt, RequiresApproval, ApprovedBy, ApprovedAt,
          InitialEstimatedSeconds, TotalMatched, TotalEligible, TotalExcluded, TotalNeedsReview,
          TotalJobs, PreflightReportJson, IdempotencyKey, CreatedBy
        )
        VALUES (
          @name, @type, @purpose, @desc, @status, @chanMode,
          @chanCfg, @recipCfg, @rateCfg, @fbCfg,
          @waTpl, @smsTpl, @waBody, @smsBody,
          @tz, @schedAt, @reqApp, @appBy, @appAt,
          @initEst, @matched, @eligible, @excluded, @review,
          @totalJobs, @preflight, @idem, @createdBy
        );
        SELECT CAST(SCOPE_IDENTITY() AS INT) AS Id;
      `);

    const campaignId = campInsert.recordset[0].Id;

    // Persist CampaignRecipients manifest
    for (const r of evaluation.recipients) {
      const rReq = new mssql.Request(tx);
      await rReq
        .input("cid", campaignId)
        .input("sid", r.studentId || null)
        .input("regNo", r.registrationNumber || null)
        .input("rName", r.recipientName || null)
        .input("rType", r.recipientType)
        .input("phone", r.phoneNumber || null)
        .input("sClass", r.studentClassification || null)
        .input("eStatus", r.eligibilityStatus)
        .input("eReason", r.exclusionReason || null)
        .input("selChans", Array.isArray(r.selectedChannels) ? r.selectedChannels.join(",") : null)
        .input("pendingAmt", r.pendingAmount ?? null)
        .input("dueDate", r.dueDate ? new Date(r.dueDate) : null)
        .input("vars", r.variables ? JSON.stringify(r.variables) : null)
        .query(`
          INSERT INTO dbo.CampaignRecipients (
            CampaignId, StudentId, RegistrationNumber, RecipientName, RecipientType,
            PhoneNumber, StudentClassification, EligibilityStatus, ExclusionReason,
            SelectedChannels, PendingAmount, DueDate, VariablesJson
          )
          VALUES (
            @cid, @sid, @regNo, @rName, @rType,
            @phone, @sClass, @eStatus, @eReason,
            @selChans, @pendingAmt, @dueDate, @vars
          )
        `);
    }

    let queuedJobs = 0;
    if (shouldCreateQueueJobsNow) {
      queuedJobs = await materializeCampaignQueueJobsInTx(tx, {
        campaignId,
        feeReminderRunId,
        eligibleList,
        purposeCategory,
        whatsappTemplateId,
        smsTemplateId,
        whatsappMessageBody,
        smsMessageBody,
        messageTitle: messageTitle || campaignName,
        scheduledAt: isScheduledFuture ? scheduledAt : null,
        settings,
        waMaxRetries: Number(waRate.maxRetries) || 3,
        smsMaxRetries: Number(smsRate.maxRetries) || 3,
        createdBy: user?.UserId || null,
      });
    }

    await tx.commit();

    await recordAuditLog({
      user,
      actionType: "CREATE_CAMPAIGN",
      entityType: "Campaign",
      entityId: campaignId,
      summary: `Created ${campaignType} campaign "${campaignName}" (${initialStatus}, ${queuedJobs} jobs)`,
      details: { campaignId, campaignType, purposeCategory, channelMode, initialStatus, queuedJobs },
      ipAddress,
    });

    const campRowRes = await pool
      .request()
      .input("id", campaignId)
      .query("SELECT * FROM dbo.Campaigns WHERE Id = @id");

    return {
      campaign: campRowRes.recordset[0],
      deduplicated: false,
      queuedJobs,
      recipientSummary: evaluation.summary,
      timeEstimate: estimate,
    };
  } catch (err) {
    try {
      await tx.rollback();
    } catch {
      // ignore rollback secondary errors
    }
    throw err;
  }
}

async function materializeCampaignQueueJobsInTx(
  txOrPool,
  {
    campaignId,
    feeReminderRunId = null,
    eligibleList,
    purposeCategory,
    whatsappTemplateId,
    smsTemplateId,
    whatsappMessageBody,
    smsMessageBody,
    messageTitle,
    scheduledAt = null,
    settings,
    waMaxRetries = 3,
    smsMaxRetries = 3,
    createdBy = null,
  }
) {
  let count = 0;
  const jobStatus = scheduledAt ? JOB_STATUSES.SCHEDULED : JOB_STATUSES.PENDING;

  for (const r of eligibleList) {
    const eventId = makeEventId(`cmp${campaignId}`);
    const hasBothForRecipient =
      r.selectedChannels.includes(CHANNELS.WHATSAPP) &&
      r.selectedChannels.includes(CHANNELS.SMS);

    const renderedWa = whatsappMessageBody
      ? renderMessageTemplate(whatsappMessageBody, r.variables || {}).rendered
      : "";
    const renderedSms = smsMessageBody
      ? renderMessageTemplate(smsMessageBody, r.variables || {}).rendered
      : "";

    for (const ch of r.selectedChannels) {
      const isWa = ch === CHANNELS.WHATSAPP;
      // Never enable cross-channel fallback if BOTH channels are already scheduled for this recipient!
      const fb = hasBothForRecipient
        ? { fallbackAllowed: false, fallbackChannel: null }
        : resolveFallbackPolicy(ch, purposeCategory, settings);

      const altBody = isWa ? renderedSms || renderedWa : renderedWa || renderedSms;

      const ins = await enqueueJobIdempotent(txOrPool, {
        notificationEventId: eventId,
        campaignId,
        feeReminderRunId,
        studentId: r.studentId || null,
        courseId: r.courseId || null,
        registrationNumber: r.registrationNumber || null,
        recipientType: r.recipientType,
        recipientName: r.recipientName,
        recipientPhone: r.phoneNumber,
        purposeCategory,
        channel: ch,
        provider: isWa ? PROVIDERS.OPENWA : PROVIDERS.TEXTBEE,
        messageTemplateId: isWa ? whatsappTemplateId : smsTemplateId,
        messageTitle,
        messageBody: isWa ? renderedWa : renderedSms,
        fallbackAllowed: fb.fallbackAllowed,
        fallbackChannel: fb.fallbackChannel,
        fallbackMessageBody: fb.fallbackAllowed ? altBody : null,
        expectedPendingAmount: r.pendingAmount ?? null,
        status: jobStatus,
        priority: purposeCategory === PURPOSE_CATEGORIES.FEE_REMINDER ? 6 : 5,
        scheduledAt,
        maxRetries: isWa ? waMaxRetries : smsMaxRetries,
        idempotencyKey: `CMP:${campaignId}:${r.recipientType}:${ch}:${r.phoneNumber}`,
        createdBy,
      });

      if (ins.Inserted) count++;
    }
  }

  return count;
}

/**
 * Campaign Lifecycle Controls: Approve/Start, Pause, Resume, Cancel Remaining, Retry Failed (Part 7.5 & Part 11.2).
 */
async function controlCampaign(campaignId, action, user = null, ipAddress = null) {
  const pool = await connectDB();
  const campRes = await pool
    .request()
    .input("id", Number(campaignId))
    .query("SELECT * FROM dbo.Campaigns WHERE Id = @id");
  const campaign = campRes.recordset?.[0];

  if (!campaign) {
    const err = new Error("Campaign not found");
    err.status = 404;
    throw err;
  }

  const act = String(action || "").toUpperCase();

  if (act === "PAUSE") {
    if (![CAMPAIGN_STATES.RUNNING, CAMPAIGN_STATES.QUEUED, CAMPAIGN_STATES.DEGRADED].includes(campaign.Status)) {
      const err = new Error(`Cannot pause campaign in status ${campaign.Status}`);
      err.status = 400;
      throw err;
    }
    await pool
      .request()
      .input("id", campaign.Id)
      .query(`
        UPDATE dbo.Campaigns
        SET Status = 'PAUSED', PausedAt = SYSUTCDATETIME(), UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @id
      `);
  } else if (act === "RESUME" || act === "START" || act === "APPROVE") {
    const settings = await getSystemSettings();

    // If campaign was DRAFT or READY (awaiting approval) and has 0 jobs yet, materialize jobs now!
    if (
      [CAMPAIGN_STATES.DRAFT, CAMPAIGN_STATES.READY].includes(campaign.Status) &&
      Number(campaign.TotalJobs) === 0
    ) {
      const recipRes = await pool
        .request()
        .input("cid", campaign.Id)
        .query(`
          SELECT * FROM dbo.CampaignRecipients
          WHERE CampaignId = @cid AND EligibilityStatus = 'ELIGIBLE'
        `);
      const eligibleList = (recipRes.recordset || []).map((r) => ({
        studentId: r.StudentId,
        registrationNumber: r.RegistrationNumber,
        recipientName: r.RecipientName,
        recipientType: r.RecipientType,
        phoneNumber: r.PhoneNumber,
        pendingAmount: r.PendingAmount,
        selectedChannels: String(r.SelectedChannels || "")
          .split(",")
          .filter(Boolean),
        variables: r.VariablesJson ? JSON.parse(r.VariablesJson) : {},
      }));

      const tx = new mssql.Transaction(pool);
      await tx.begin();
      try {
        const queued = await materializeCampaignQueueJobsInTx(tx, {
          campaignId: campaign.Id,
          eligibleList,
          purposeCategory: campaign.PurposeCategory,
          whatsappTemplateId: campaign.WhatsAppTemplateId,
          smsTemplateId: campaign.SmsTemplateId,
          whatsappMessageBody: campaign.WhatsAppMessageBody || "",
          smsMessageBody: campaign.SmsMessageBody || "",
          messageTitle: campaign.CampaignName,
          scheduledAt: campaign.ScheduledAt && new Date(campaign.ScheduledAt) > new Date() ? campaign.ScheduledAt : null,
          settings,
          createdBy: user?.UserId || null,
        });

        const nextStatus =
          campaign.ScheduledAt && new Date(campaign.ScheduledAt) > new Date()
            ? CAMPAIGN_STATES.SCHEDULED
            : CAMPAIGN_STATES.QUEUED;

        await new mssql.Request(tx)
          .input("id", campaign.Id)
          .input("status", nextStatus)
          .input("jobs", queued)
          .input("appBy", user?.UserId || null)
          .query(`
            UPDATE dbo.Campaigns
            SET Status = @status,
                TotalJobs = @jobs,
                ApprovedBy = COALESCE(ApprovedBy, @appBy),
                ApprovedAt = COALESCE(ApprovedAt, SYSUTCDATETIME()),
                UpdatedAt = SYSUTCDATETIME()
            WHERE Id = @id
          `);
        await tx.commit();
      } catch (e) {
        await tx.rollback();
        throw e;
      }
    } else if (campaign.Status === CAMPAIGN_STATES.PAUSED || campaign.Status === CAMPAIGN_STATES.DEGRADED) {
      const extraPaused = campaign.PausedAt
        ? Math.max(0, Math.round((Date.now() - new Date(campaign.PausedAt).getTime()) / 1000))
        : 0;
      await pool
        .request()
        .input("id", campaign.Id)
        .input("extra", extraPaused)
        .query(`
          UPDATE dbo.Campaigns
          SET Status = 'RUNNING',
              PausedAt = NULL,
              AccumulatedPausedSeconds = ISNULL(AccumulatedPausedSeconds, 0) + @extra,
              UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @id
        `);
    } else if (campaign.Status === CAMPAIGN_STATES.SCHEDULED && act === "START") {
      await pool
        .request()
        .input("id", campaign.Id)
        .query(`
          UPDATE dbo.NotificationQueue
          SET Status = 'PENDING', ScheduledAt = NULL, UpdatedAt = SYSUTCDATETIME()
          WHERE CampaignId = @id AND Status = 'SCHEDULED';

          UPDATE dbo.Campaigns
          SET Status = 'QUEUED', ScheduledAt = NULL, UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @id;
        `);
    }
  } else if (act === "CANCEL") {
    // Cancel all unsent jobs; already ACCEPTED/DELIVERED messages cannot be recalled (Part 7.5 & Part 20)
    await pool
      .request()
      .input("id", campaign.Id)
      .query(`
        UPDATE dbo.NotificationQueue
        SET Status = 'CANCELLED',
            LockedAt = NULL,
            LockedBy = NULL,
            LockExpiresAt = NULL,
            LastErrorMessage = 'Cancelled by administrator',
            UpdatedAt = SYSUTCDATETIME()
        WHERE CampaignId = @id
          AND Status IN ('PENDING', 'SCHEDULED', 'RETRYING');

        UPDATE dbo.Campaigns
        SET Status = 'CANCELLED',
            CancelledAt = SYSUTCDATETIME(),
            PausedAt = NULL,
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @id;
      `);
  } else if (act === "RETRY_FAILED") {
    // Only retry explicitly FAILED jobs — NEVER blindly retry AMBIGUOUS jobs! (Part 16)
    await pool
      .request()
      .input("id", campaign.Id)
      .query(`
        UPDATE dbo.NotificationQueue
        SET Status = 'PENDING',
            RetryCount = 0,
            NextRetryAt = NULL,
            LastErrorCode = NULL,
            LastErrorMessage = 'Manual retry initiated by admin',
            UpdatedAt = SYSUTCDATETIME()
        WHERE CampaignId = @id
          AND Status = 'FAILED';

        UPDATE dbo.Campaigns
        SET Status = 'RUNNING',
            CompletedAt = NULL,
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @id;
      `);
  } else {
    const err = new Error(`Unsupported campaign control action: ${action}`);
    err.status = 400;
    throw err;
  }

  await recordAuditLog({
    user,
    actionType: `CAMPAIGN_${act}`,
    entityType: "Campaign",
    entityId: campaign.Id,
    summary: `Executed ${act} on campaign #${campaign.Id} (${campaign.CampaignName})`,
    ipAddress,
  });

  return getCampaignLiveDetails(campaign.Id);
}

/**
 * Evaluates and triggers automatic cross-channel fallback for a failed primary job
 * when configured, consented, and not already delivered/queued on the alternative channel
 * (Part 4.4, 4.5, 4.7, 16, 20).
 */
async function tryTriggerFallbackForJob(pool, job, failureReason, settings) {
  if (job.IsFallback) return { triggered: false, reason: "Job is already a fallback job" };
  if (!job.FallbackAllowed || !job.FallbackChannel) {
    return { triggered: false, reason: "Fallback not enabled for this job/purpose" };
  }

  const altChannel = job.FallbackChannel;
  const altProvider = altChannel === CHANNELS.SMS ? PROVIDERS.TEXTBEE : PROVIDERS.OPENWA;

  // Check if an active/sent job already exists under the same NotificationEventId for altChannel
  const existingAlt = await pool
    .request()
    .input("eventId", job.NotificationEventId)
    .input("altChan", altChannel)
    .query(`
      SELECT TOP 1 Id, Status
      FROM dbo.NotificationQueue
      WHERE NotificationEventId = @eventId
        AND Channel = @altChan
        AND Status NOT IN ('CANCELLED')
    `);

  if (existingAlt.recordset?.length > 0) {
    return {
      triggered: false,
      reason: "Alternative channel job already exists for this notification event",
    };
  }

  // Re-verify recipient consent for the fallback channel!
  const prefRes = await pool
    .request()
    .input("phone", job.RecipientPhone)
    .input("rtype", job.RecipientType)
    .query(`
      SELECT TOP 1 *
      FROM dbo.CommunicationPreferences
      WHERE PhoneNumber = @phone AND RecipientType = @rtype
    `);
  const prefRow = prefRes.recordset?.[0] || null;
  const consent = checkConsentForChannel({
    prefRow,
    channel: altChannel,
    purposeCategory: job.PurposeCategory,
  });

  if (!consent.allowed) {
    return { triggered: false, reason: `Fallback blocked by consent: ${consent.reason}` };
  }

  const delaySec = Number(settings?.fallbackMatrix?.fallbackDelaySec) || 0;
  const nextAt = delaySec > 0 ? new Date(Date.now() + delaySec * 1000) : null;

  const ins = await enqueueJobIdempotent(pool, {
    notificationEventId: job.NotificationEventId,
    parentJobId: job.Id,
    isFallback: true,
    fallbackReason: String(failureReason || `${job.Provider} unavailable`).slice(0, 290),
    campaignId: job.CampaignId || null,
    feeReminderRunId: job.FeeReminderRunId || null,
    studentId: job.StudentId || null,
    courseId: job.CourseId || null,
    registrationNumber: job.RegistrationNumber || null,
    recipientType: job.RecipientType,
    recipientName: job.RecipientName || null,
    recipientPhone: job.RecipientPhone,
    purposeCategory: job.PurposeCategory,
    channel: altChannel,
    provider: altProvider,
    messageTemplateId: null,
    messageTitle: job.MessageTitle,
    messageBody: job.FallbackMessageBody || job.MessageBody,
    fallbackAllowed: false,
    fallbackChannel: null,
    expectedPendingAmount: job.ExpectedPendingAmount ?? null,
    status: JOB_STATUSES.PENDING,
    priority: job.Priority,
    nextRetryAt: nextAt,
    maxRetries:
      altChannel === CHANNELS.SMS
        ? Number(settings?.smsRateLimit?.maxRetries) || 3
        : Number(settings?.whatsappRateLimit?.maxRetries) || 3,
    idempotencyKey: `FALLBACK:${job.NotificationEventId}:${altChannel}:${job.RecipientPhone}`,
    createdBy: job.CreatedBy || null,
  });

  if (ins.Inserted) {
    // Mark original job as FALLBACK_TRIGGERED while preserving full audit history
    await pool
      .request()
      .input("id", job.Id)
      .input("reason", String(failureReason || "Primary gateway unavailable").slice(0, 480))
      .query(`
        UPDATE dbo.NotificationQueue
        SET Status = 'FALLBACK_TRIGGERED',
            LockedAt = NULL,
            LockedBy = NULL,
            LockExpiresAt = NULL,
            LastErrorMessage = @reason,
            UpdatedAt = SYSUTCDATETIME()
        WHERE Id = @id
      `);
    return { triggered: true, fallbackJobId: ins.Id, fallbackChannel: altChannel };
  }

  return { triggered: false, reason: "Fallback idempotency key already existed" };
}

/**
 * Reconciles campaign completion status from its underlying NotificationQueue jobs.
 */
async function reconcileCampaignStatuses(pool, specificCampaignId = null) {
  const req = pool.request();
  let filterSql = "WHERE c.Status IN ('QUEUED', 'RUNNING', 'DEGRADED')";
  if (specificCampaignId) {
    req.input("cid", Number(specificCampaignId));
    filterSql = "WHERE c.Id = @cid AND c.Status IN ('QUEUED', 'RUNNING', 'DEGRADED')";
  }

  const res = await req.query(`
    SELECT
      c.Id,
      c.Status,
      c.StartedAt,
      COUNT(q.Id) AS totalJobs,
      SUM(CASE WHEN q.Status IN ('PENDING', 'SCHEDULED', 'PROCESSING', 'RETRYING') THEN 1 ELSE 0 END) AS activeJobs,
      SUM(CASE WHEN q.Status IN ('ACCEPTED', 'DELIVERED') THEN 1 ELSE 0 END) AS succeededJobs,
      SUM(CASE WHEN q.Status IN ('FAILED', 'AMBIGUOUS') THEN 1 ELSE 0 END) AS errorJobs
    FROM dbo.Campaigns c
    LEFT JOIN dbo.NotificationQueue q ON q.CampaignId = c.Id
    ${filterSql}
    GROUP BY c.Id, c.Status, c.StartedAt
  `);

  for (const row of res.recordset || []) {
    if (Number(row.totalJobs) === 0) continue;

    if (Number(row.activeJobs) === 0) {
      const finalState =
        Number(row.errorJobs) === 0
          ? CAMPAIGN_STATES.COMPLETED
          : Number(row.succeededJobs) > 0
          ? CAMPAIGN_STATES.COMPLETED_WITH_ERRORS
          : CAMPAIGN_STATES.FAILED;

      await pool
        .request()
        .input("id", row.Id)
        .input("st", finalState)
        .query(`
          UPDATE dbo.Campaigns
          SET Status = @st,
              StartedAt = COALESCE(StartedAt, SYSUTCDATETIME()),
              CompletedAt = SYSUTCDATETIME(),
              UpdatedAt = SYSUTCDATETIME()
          WHERE Id = @id
        `);
    }
  }
}

/**
 * Recovers expired PROCESSING worker locks after a worker crash or SQL reconnection
 * (Part 4.3, Part 16, Part 20, Part 21 #14).
 */
async function recoverExpiredLocksAndScheduledCampaigns(pool) {
  // 1. Recover expired PROCESSING locks safely:
  // Increment RetryCount; if already over MaxRetries mark FAILED, else return to RETRYING
  const lockRes = await pool.request().query(`
    UPDATE dbo.NotificationQueue
    SET
      Status = CASE WHEN RetryCount + 1 > MaxRetries THEN 'FAILED' ELSE 'RETRYING' END,
      RetryCount = RetryCount + 1,
      LockedAt = NULL,
      LockedBy = NULL,
      LockExpiresAt = NULL,
      LastErrorCode = 'WORKER_LOCK_EXPIRED',
      LastErrorMessage = 'Recovered from expired worker lock after crash/interruption',
      UpdatedAt = SYSUTCDATETIME()
    OUTPUT INSERTED.Id
    WHERE Status = 'PROCESSING'
      AND LockExpiresAt IS NOT NULL
      AND LockExpiresAt < SYSUTCDATETIME()
  `);

  // 2. Promote due SCHEDULED campaigns & their jobs atomically
  const schedRes = await pool.request().query(`
    UPDATE dbo.Campaigns
    SET Status = 'QUEUED', UpdatedAt = SYSUTCDATETIME()
    OUTPUT INSERTED.Id
    WHERE Status = 'SCHEDULED'
      AND ScheduledAt IS NOT NULL
      AND ScheduledAt <= SYSUTCDATETIME()
  `);

  const promotedIds = (schedRes.recordset || []).map((r) => r.Id);
  if (promotedIds.length > 0) {
    const pReq = pool.request();
    const tokens = promotedIds.map((id, i) => {
      pReq.input(`cid${i}`, id);
      return `@cid${i}`;
    });
    await pReq.query(`
      UPDATE dbo.NotificationQueue
      SET Status = 'PENDING', UpdatedAt = SYSUTCDATETIME()
      WHERE CampaignId IN (${tokens.join(",")})
        AND Status = 'SCHEDULED'
    `);
  }

  // Also promote any standalone due SCHEDULED jobs
  await pool.request().query(`
    UPDATE dbo.NotificationQueue
    SET Status = 'PENDING', UpdatedAt = SYSUTCDATETIME()
    WHERE CampaignId IS NULL
      AND Status = 'SCHEDULED'
      AND ScheduledAt IS NOT NULL
      AND ScheduledAt <= SYSUTCDATETIME()
  `);

  await reconcileCampaignStatuses(pool);

  return {
    recoveredLocks: lockRes.recordset?.length || 0,
    promotedCampaigns: promotedIds.length,
  };
}

/**
 * Fetches rich live monitoring metrics for a single campaign (Part 11).
 */
async function getCampaignLiveDetails(campaignId) {
  const pool = await connectDB();
  const settings = await getSystemSettings();

  const campRes = await pool
    .request()
    .input("id", Number(campaignId))
    .query("SELECT * FROM dbo.Campaigns WHERE Id = @id");
  const campaign = campRes.recordset?.[0];
  if (!campaign) return null;

  const countsRes = await pool
    .request()
    .input("id", Number(campaignId))
    .query(`
      SELECT
        COUNT(*) AS totalJobs,
        SUM(CASE WHEN Status = 'ACCEPTED' THEN 1 ELSE 0 END) AS acceptedCount,
        SUM(CASE WHEN Status = 'DELIVERED' THEN 1 ELSE 0 END) AS deliveredCount,
        SUM(CASE WHEN Status = 'FAILED' THEN 1 ELSE 0 END) AS failedCount,
        SUM(CASE WHEN Status = 'AMBIGUOUS' THEN 1 ELSE 0 END) AS ambiguousCount,
        SUM(CASE WHEN Status IN ('PENDING', 'SCHEDULED', 'PROCESSING') THEN 1 ELSE 0 END) AS pendingCount,
        SUM(CASE WHEN Status = 'RETRYING' THEN 1 ELSE 0 END) AS retryingCount,
        SUM(CASE WHEN Status = 'CANCELLED' THEN 1 ELSE 0 END) AS cancelledCount,
        SUM(CASE WHEN Status = 'FALLBACK_TRIGGERED' THEN 1 ELSE 0 END) AS fallbackTriggeredCount,
        SUM(CASE WHEN Status = 'SKIPPED_RECONCILED' THEN 1 ELSE 0 END) AS reconciledSkippedCount,
        SUM(CASE WHEN Channel = 'WHATSAPP' THEN 1 ELSE 0 END) AS whatsappTotal,
        SUM(CASE WHEN Channel = 'WHATSAPP' AND Status IN ('ACCEPTED', 'DELIVERED') THEN 1 ELSE 0 END) AS whatsappSent,
        SUM(CASE WHEN Channel = 'WHATSAPP' AND Status IN ('PENDING', 'SCHEDULED', 'PROCESSING', 'RETRYING') THEN 1 ELSE 0 END) AS whatsappPending,
        SUM(CASE WHEN Channel = 'SMS' THEN 1 ELSE 0 END) AS smsTotal,
        SUM(CASE WHEN Channel = 'SMS' AND Status IN ('ACCEPTED', 'DELIVERED') THEN 1 ELSE 0 END) AS smsSent,
        SUM(CASE WHEN Channel = 'SMS' AND Status IN ('PENDING', 'SCHEDULED', 'PROCESSING', 'RETRYING') THEN 1 ELSE 0 END) AS smsPending
      FROM dbo.NotificationQueue
      WHERE CampaignId = @id
    `);

  const latencyRes = await pool
    .request()
    .input("id", Number(campaignId))
    .query(`
      SELECT
        Channel,
        AVG(CAST(LatencyMs AS FLOAT)) AS avgLatencyMs
      FROM dbo.NotificationLogs
      WHERE CampaignId = @id AND LatencyMs IS NOT NULL
      GROUP BY Channel
    `);

  const healthRes = await pool
    .request()
    .query("SELECT ComponentId, Status, CircuitState, ErrorMessage FROM dbo.CommGatewayHealth");
  const gwMap = Object.fromEntries((healthRes.recordset || []).map((r) => [r.ComponentId, r]));

  const c = countsRes.recordset?.[0] || {};
  const latMap = Object.fromEntries(
    (latencyRes.recordset || []).map((r) => [r.Channel, r.avgLatencyMs])
  );

  let rateCfg = {};
  try {
    rateCfg = campaign.RateLimitConfiguration ? JSON.parse(campaign.RateLimitConfiguration) : {};
  } catch {
    rateCfg = {};
  }

  const liveEstimate = estimateLiveCampaignProgress({
    campaign,
    pendingWhatsappJobs: Number(c.whatsappPending) || 0,
    pendingSmsJobs: Number(c.smsPending) || 0,
    retryingJobs: Number(c.retryingCount) || 0,
    avgWhatsappLatencyMs: latMap.WHATSAPP ?? null,
    avgSmsLatencyMs: latMap.SMS ?? null,
    whatsappGatewayStatus: gwMap[COMPONENT_IDS.OPENWA]?.Status || CONNECTION_STATES.UNKNOWN,
    smsGatewayStatus: gwMap[COMPONENT_IDS.TEXTBEE]?.Status || CONNECTION_STATES.UNKNOWN,
    whatsappRateLimit: rateCfg.whatsapp || settings.whatsappRateLimit,
    smsRateLimit: rateCfg.sms || settings.smsRateLimit,
  });

  const totalJobs = Number(c.totalJobs) || 0;
  const processedCount =
    (Number(c.acceptedCount) || 0) +
    (Number(c.deliveredCount) || 0) +
    (Number(c.failedCount) || 0) +
    (Number(c.ambiguousCount) || 0) +
    (Number(c.cancelledCount) || 0) +
    (Number(c.reconciledSkippedCount) || 0);

  return {
    campaign,
    metrics: {
      totalRecipients: campaign.TotalEligible,
      totalJobs,
      sentAccepted: (Number(c.acceptedCount) || 0) + (Number(c.deliveredCount) || 0),
      acceptedOnly: Number(c.acceptedCount) || 0,
      deliveredVerified: Number(c.deliveredCount) || 0,
      failed: Number(c.failedCount) || 0,
      ambiguous: Number(c.ambiguousCount) || 0,
      pending: Number(c.pendingCount) || 0,
      retrying: Number(c.retryingCount) || 0,
      cancelled: Number(c.cancelledCount) || 0,
      fallbackTriggered: Number(c.fallbackTriggeredCount) || 0,
      reconciledSkipped: Number(c.reconciledSkippedCount) || 0,
      remaining: (Number(c.pendingCount) || 0) + (Number(c.retryingCount) || 0),
      progressPercent: totalJobs > 0 ? Math.min(100, Math.round((processedCount / totalJobs) * 100)) : 0,
      whatsapp: {
        total: Number(c.whatsappTotal) || 0,
        sent: Number(c.whatsappSent) || 0,
        pending: Number(c.whatsappPending) || 0,
      },
      sms: {
        total: Number(c.smsTotal) || 0,
        sent: Number(c.smsSent) || 0,
        pending: Number(c.smsPending) || 0,
      },
    },
    timing: liveEstimate,
    gateways: gwMap,
  };
}

/**
 * Reconciles an AMBIGUOUS job when admin or provider webhook confirms outcome (Part 16 & Part 21 #32).
 */
async function reconcileAmbiguousJob(jobId, { confirmedDelivered, providerMessageId = null, notes = null }, user = null) {
  const pool = await connectDB();
  const newStatus = confirmedDelivered ? JOB_STATUSES.DELIVERED : JOB_STATUSES.PENDING;

  await pool
    .request()
    .input("id", Number(jobId))
    .input("status", newStatus)
    .input("pmid", providerMessageId)
    .input("note", notes || (confirmedDelivered ? "Confirmed delivered via reconciliation" : "Confirmed unsent; re-queued safely"))
    .query(`
      UPDATE dbo.NotificationQueue
      SET Status = @status,
          ProviderMessageId = COALESCE(@pmid, ProviderMessageId),
          SentAt = CASE WHEN @status = 'DELIVERED' THEN COALESCE(SentAt, SYSUTCDATETIME()) ELSE SentAt END,
          DeliveredAt = CASE WHEN @status = 'DELIVERED' THEN SYSUTCDATETIME() ELSE DeliveredAt END,
          LastErrorMessage = @note,
          UpdatedAt = SYSUTCDATETIME()
      WHERE Id = @id AND Status = 'AMBIGUOUS'
    `);

  await recordAuditLog({
    user,
    actionType: "RECONCILE_AMBIGUOUS_JOB",
    entityType: "NotificationQueue",
    entityId: jobId,
    summary: `Reconciled ambiguous job #${jobId} -> ${newStatus}`,
    details: { confirmedDelivered, providerMessageId, notes },
  });

  return { id: Number(jobId), newStatus };
}

module.exports = {
  makeEventId,
  resolveFallbackPolicy,
  enqueueJobIdempotent,
  enqueueRegistrationNotificationsInTransaction,
  runCampaignPreflight,
  createAndQueueCampaign,
  controlCampaign,
  tryTriggerFallbackForJob,
  reconcileCampaignStatuses,
  recoverExpiredLocksAndScheduledCampaigns,
  getCampaignLiveDetails,
  reconcileAmbiguousJob,
};
