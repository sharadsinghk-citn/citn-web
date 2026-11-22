const { connectDB } = require("../config/db");
const {
  COMPONENT_IDS,
  CONNECTION_STATES,
  CIRCUIT_STATES,
  TEMPLATE_CATEGORIES,
  DEFAULT_SYSTEM_SETTINGS,
} = require("../services/communication/constants");

async function tableExists(pool, table) {
  const result = await pool
    .request()
    .input("table", table)
    .query(`
      SELECT 1 AS ok
      FROM INFORMATION_SCHEMA.TABLES
      WHERE TABLE_SCHEMA = 'dbo'
        AND TABLE_NAME = @table
        AND TABLE_TYPE = 'BASE TABLE'
    `);
  return result.recordset.length > 0;
}

async function indexExists(pool, table, indexName) {
  const result = await pool
    .request()
    .input("table", table)
    .input("indexName", indexName)
    .query(`
      SELECT 1 AS ok
      FROM sys.indexes i
      JOIN sys.tables t ON t.object_id = i.object_id
      WHERE t.name = @table AND i.name = @indexName
    `);
  return result.recordset.length > 0;
}

async function createIndexIfMissing(pool, table, indexName, ddl) {
  try {
    if (!(await indexExists(pool, table, indexName))) {
      await pool.request().query(ddl);
      console.log(`✅ Created index ${indexName} on dbo.${table}`);
    }
  } catch (err) {
    console.warn(`⚠️ Skipped index ${indexName}: ${err.message}`);
  }
}

/**
 * Default seeded templates (Part 5.2, Part 12.6, Part 13, Part 14).
 * Separate SMS and WhatsApp versions where appropriate.
 */
const DEFAULT_TEMPLATES = [
  {
    TemplateCode: "REG_CONFIRM_WA",
    TemplateName: "Student Registration Confirmation (WhatsApp)",
    TemplateCategory: TEMPLATE_CATEGORIES.REGISTRATION_CONFIRMATION,
    Channel: "WHATSAPP",
    MessageContent:
      "Hello!\n\nYour registration at CITN Institute has been successfully completed.\n\nStudent Name: {{studentName}}\n\nRegistration Number: {{registrationNumber}}\n\nPlease keep your registration number for future reference.\n\nThank you,\nCITN Institute.",
    IsSystem: 1,
  },
  {
    TemplateCode: "REG_CONFIRM_SMS",
    TemplateName: "Student Registration Confirmation (SMS)",
    TemplateCategory: TEMPLATE_CATEGORIES.REGISTRATION_CONFIRMATION,
    Channel: "SMS",
    MessageContent:
      "Hello! Your registration at CITN Institute has been successfully completed. Student Name: {{studentName}}, Registration Number: {{registrationNumber}}. Please keep your registration number for future reference. Thank you, CITN Institute.",
    IsSystem: 1,
  },
  {
    TemplateCode: "FEE_REMINDER_WA",
    TemplateName: "Gentle Fee Payment Reminder (WhatsApp)",
    TemplateCategory: TEMPLATE_CATEGORIES.FEE_REMINDER,
    Channel: "WHATSAPP",
    MessageContent:
      "Dear Parent/Student,\n\nThis is a gentle reminder from CITN Institute regarding the pending fee payment for the current period.\n\nStudent Name: {{studentName}}\n\nRegistration Number: {{registrationNumber}}\n\nPending Amount: ₹{{pendingAmount}}\n\nDue Date: {{dueDate}}\n\nKindly contact the administration for payment details or clarification.\n\nThank you,\nCITN Institute Administration.",
    IsSystem: 1,
  },
  {
    TemplateCode: "FEE_REMINDER_SMS",
    TemplateName: "Gentle Fee Payment Reminder (SMS)",
    TemplateCategory: TEMPLATE_CATEGORIES.FEE_REMINDER,
    Channel: "SMS",
    MessageContent:
      "Dear Parent/Student, gentle reminder from CITN Institute regarding pending fee for {{studentName}} (Reg: {{registrationNumber}}). Pending Amount: Rs.{{pendingAmount}}, Due Date: {{dueDate}}. Kindly contact administration for details. Thank you, CITN Institute.",
    IsSystem: 1,
  },
  {
    TemplateCode: "FEE_ACK_BOTH",
    TemplateName: "Fee Payment Acknowledgement",
    TemplateCategory: TEMPLATE_CATEGORIES.PAYMENT_ACKNOWLEDGEMENT,
    Channel: "BOTH",
    MessageContent:
      "Dear {{studentName}}, thank you for your fee payment at {{instituteName}} for {{courseName}} (Reg: {{registrationNumber}}). Please retain your receipt for future reference.",
    IsSystem: 1,
  },
  {
    TemplateCode: "COURSE_ASSIGN_BOTH",
    TemplateName: "Course Assignment Notification",
    TemplateCategory: TEMPLATE_CATEGORIES.COURSE_ASSIGNMENT,
    Channel: "BOTH",
    MessageContent:
      "Hello {{studentName}} ({{registrationNumber}}), you have been enrolled in {{courseName}} at {{instituteName}}. Batch: {{batchName}}. Contact {{adminContact}} for schedule details.",
    IsSystem: 1,
  },
  {
    TemplateCode: "TEST_ANNOUNCE_BOTH",
    TemplateName: "Upcoming Test Announcement",
    TemplateCategory: TEMPLATE_CATEGORIES.TEST_ANNOUNCEMENT,
    Channel: "BOTH",
    MessageContent:
      "Dear {{studentName}}, an assessment for {{courseName}} is scheduled on {{testDate}} at {{instituteName}}. Please prepare accordingly and arrive on time.",
    IsSystem: 1,
  },
  {
    TemplateCode: "ATTENDANCE_ALERT_BOTH",
    TemplateName: "Student Attendance Update",
    TemplateCategory: TEMPLATE_CATEGORIES.ATTENDANCE_ALERT,
    Channel: "BOTH",
    MessageContent:
      "Dear Parent, this is an attendance update from {{instituteName}} for {{studentName}} (Reg: {{registrationNumber}}, Course: {{courseName}}). For queries, contact {{adminContact}}.",
    IsSystem: 1,
  },
  {
    TemplateCode: "FESTIVAL_DIWALI_WA",
    TemplateName: "Diwali Wishes (WhatsApp)",
    TemplateCategory: TEMPLATE_CATEGORIES.FESTIVAL_WISHES,
    Channel: "WHATSAPP",
    MessageContent:
      "Dear {{studentName}} & Family,\n\nWarm greetings on the auspicious occasion of Diwali! May this festival of lights bring joy, knowledge, and prosperity to you.\n\nBest wishes,\n{{instituteName}}",
    IsSystem: 1,
  },
  {
    TemplateCode: "FESTIVAL_HOLI_WA",
    TemplateName: "Holi Wishes (WhatsApp)",
    TemplateCategory: TEMPLATE_CATEGORIES.FESTIVAL_WISHES,
    Channel: "WHATSAPP",
    MessageContent:
      "Dear {{studentName}} & Family,\n\nWishing you a joyful and colorful Holi filled with happiness and success!\n\nWarm regards,\n{{instituteName}}",
    IsSystem: 1,
  },
  {
    TemplateCode: "HOLIDAY_NOTICE_BOTH",
    TemplateName: "Institute Holiday Notice",
    TemplateCategory: TEMPLATE_CATEGORIES.HOLIDAY_NOTICE,
    Channel: "BOTH",
    MessageContent:
      "Dear {{studentName}}, please note that {{instituteName}} will remain closed on {{testDate}} on account of an institutional holiday. Regular classes will resume thereafter.",
    IsSystem: 1,
  },
  {
    TemplateCode: "GENERAL_ANNOUNCE_BOTH",
    TemplateName: "General Institute Announcement",
    TemplateCategory: TEMPLATE_CATEGORIES.GENERAL_ANNOUNCEMENT,
    Channel: "BOTH",
    MessageContent:
      "Dear {{studentName}} ({{registrationNumber}}), important update from {{instituteName}}. For assistance, reach out to {{adminContact}}.",
    IsSystem: 1,
  },
];

/**
 * Ensures all SQL Server 2025 tables, indexes, default settings, health rows,
 * and system message templates for the CITN Communication Platform exist.
 *
 * Strictly additive: NEVER alters, drops, or duplicates existing student,
 * course, attendance, marks, or fee tables.
 */
async function ensureCommunicationSchema() {
  const pool = await connectDB();

  /* ------------------------------------------------------------------
   * 1. dbo.CommSystemSettings — Centralized admin & automation config
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "CommSystemSettings"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CommSystemSettings (
        SettingKey    NVARCHAR(100) NOT NULL PRIMARY KEY,
        SettingJson   NVARCHAR(MAX) NOT NULL,
        Description   NVARCHAR(300) NULL,
        UpdatedBy     INT           NULL,
        UpdatedAt     DATETIME2     NOT NULL CONSTRAINT DF_CommSystemSettings_UpdatedAt DEFAULT (SYSUTCDATETIME())
      )
    `);
    console.log("✅ Created table dbo.CommSystemSettings");
  }

  /* ------------------------------------------------------------------
   * 2. dbo.CommGatewayHealth — Connection Health Manager & Circuit Breaker
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "CommGatewayHealth"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CommGatewayHealth (
        ComponentId          NVARCHAR(50)  NOT NULL PRIMARY KEY,
        Status               NVARCHAR(40)  NOT NULL CONSTRAINT DF_CommGatewayHealth_Status DEFAULT ('UNKNOWN'),
        CircuitState         NVARCHAR(20)  NOT NULL CONSTRAINT DF_CommGatewayHealth_Circuit DEFAULT ('CLOSED'),
        ConsecutiveFailures  INT           NOT NULL CONSTRAINT DF_CommGatewayHealth_Failures DEFAULT (0),
        CircuitOpenedAt      DATETIME2     NULL,
        LastCheckAt          DATETIME2     NULL,
        LastSuccessAt        DATETIME2     NULL,
        LastFailureAt        DATETIME2     NULL,
        ResponseTimeMs       INT           NULL,
        ErrorCode            NVARCHAR(80)  NULL,
        ErrorMessage         NVARCHAR(500) NULL,
        WorkerPid            INT           NULL,
        WorkerHostname       NVARCHAR(150) NULL,
        MetadataJson         NVARCHAR(MAX) NULL,
        UpdatedAt            DATETIME2     NOT NULL CONSTRAINT DF_CommGatewayHealth_UpdatedAt DEFAULT (SYSUTCDATETIME())
      )
    `);
    console.log("✅ Created table dbo.CommGatewayHealth");
  }

  /* ------------------------------------------------------------------
   * 3. dbo.MessageTemplates — Reusable SMS & WhatsApp template library
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "MessageTemplates"))) {
    await pool.request().query(`
      CREATE TABLE dbo.MessageTemplates (
        Id                INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        TemplateCode      NVARCHAR(80)  NULL,
        TemplateName      NVARCHAR(200) NOT NULL,
        TemplateCategory  NVARCHAR(100) NOT NULL,
        Channel           NVARCHAR(20)  NOT NULL CONSTRAINT DF_MessageTemplates_Channel DEFAULT ('BOTH'),
        MessageContent    NVARCHAR(MAX) NOT NULL,
        DltTemplateId     NVARCHAR(100) NULL,
        DltSenderId       NVARCHAR(30)  NULL,
        IsSystem          BIT           NOT NULL CONSTRAINT DF_MessageTemplates_IsSystem DEFAULT (0),
        IsActive          BIT           NOT NULL CONSTRAINT DF_MessageTemplates_IsActive DEFAULT (1),
        CreatedBy         INT           NULL,
        CreatedAt         DATETIME2     NOT NULL CONSTRAINT DF_MessageTemplates_CreatedAt DEFAULT (SYSUTCDATETIME()),
        UpdatedAt         DATETIME2     NOT NULL CONSTRAINT DF_MessageTemplates_UpdatedAt DEFAULT (SYSUTCDATETIME())
      )
    `);
    console.log("✅ Created table dbo.MessageTemplates");
  }

  await createIndexIfMissing(
    pool,
    "MessageTemplates",
    "UQ_MessageTemplates_Code",
    "CREATE UNIQUE INDEX UQ_MessageTemplates_Code ON dbo.MessageTemplates (TemplateCode) WHERE TemplateCode IS NOT NULL"
  );
  await createIndexIfMissing(
    pool,
    "MessageTemplates",
    "IX_MessageTemplates_Category_Active",
    "CREATE INDEX IX_MessageTemplates_Category_Active ON dbo.MessageTemplates (TemplateCategory, Channel, IsActive)"
  );

  /* ------------------------------------------------------------------
   * 4. dbo.CommunicationPreferences — Consent, opt-out & admin overrides
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "CommunicationPreferences"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CommunicationPreferences (
        Id                             INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        StudentId                      INT           NULL,
        RecipientType                  NVARCHAR(20)  NOT NULL CONSTRAINT DF_CommPrefs_RecipientType DEFAULT ('STUDENT'),
        PhoneNumber                    NVARCHAR(30)  NOT NULL,
        SMSConsent                     BIT           NOT NULL CONSTRAINT DF_CommPrefs_SMSConsent DEFAULT (1),
        WhatsAppConsent                BIT           NOT NULL CONSTRAINT DF_CommPrefs_WAConsent DEFAULT (1),
        PromotionalConsent             BIT           NOT NULL CONSTRAINT DF_CommPrefs_PromoConsent DEFAULT (1),
        TransactionalConsent           BIT           NOT NULL CONSTRAINT DF_CommPrefs_TxnConsent DEFAULT (1),
        FeeReminderConsent             BIT           NOT NULL CONSTRAINT DF_CommPrefs_FeeConsent DEFAULT (1),
        OptOutStatus                   BIT           NOT NULL CONSTRAINT DF_CommPrefs_OptOut DEFAULT (0),
        OptOutReason                   NVARCHAR(300) NULL,
        StudentClassificationOverride  NVARCHAR(50)  NULL,
        ConsentSource                  NVARCHAR(100) NOT NULL CONSTRAINT DF_CommPrefs_Source DEFAULT ('INSTITUTE_REGISTRATION'),
        ConsentTimestamp               DATETIME2     NOT NULL CONSTRAINT DF_CommPrefs_ConsentTs DEFAULT (SYSUTCDATETIME()),
        UpdatedBy                      INT           NULL,
        UpdatedAt                      DATETIME2     NOT NULL CONSTRAINT DF_CommPrefs_UpdatedAt DEFAULT (SYSUTCDATETIME())
      )
    `);
    console.log("✅ Created table dbo.CommunicationPreferences");
  }

  await createIndexIfMissing(
    pool,
    "CommunicationPreferences",
    "IX_CommPrefs_Phone_Type",
    "CREATE INDEX IX_CommPrefs_Phone_Type ON dbo.CommunicationPreferences (PhoneNumber, RecipientType) INCLUDE (StudentId, SMSConsent, WhatsAppConsent, OptOutStatus)"
  );
  await createIndexIfMissing(
    pool,
    "CommunicationPreferences",
    "IX_CommPrefs_StudentId",
    "CREATE INDEX IX_CommPrefs_StudentId ON dbo.CommunicationPreferences (StudentId) WHERE StudentId IS NOT NULL"
  );

  /* ------------------------------------------------------------------
   * 5. dbo.Campaigns — Bulk, Festival, Event, Academic & Fee Campaigns
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "Campaigns"))) {
    await pool.request().query(`
      CREATE TABLE dbo.Campaigns (
        Id                        INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        CampaignName              NVARCHAR(250) NOT NULL,
        CampaignType              NVARCHAR(60)  NOT NULL,
        PurposeCategory           NVARCHAR(40)  NOT NULL CONSTRAINT DF_Campaigns_Purpose DEFAULT ('ACADEMIC'),
        Description               NVARCHAR(1000) NULL,
        Status                    NVARCHAR(40)  NOT NULL CONSTRAINT DF_Campaigns_Status DEFAULT ('DRAFT'),
        ChannelMode               NVARCHAR(20)  NOT NULL CONSTRAINT DF_Campaigns_ChannelMode DEFAULT ('BOTH'),
        ChannelConfiguration      NVARCHAR(MAX) NULL,
        RecipientConfiguration    NVARCHAR(MAX) NULL,
        RateLimitConfiguration    NVARCHAR(MAX) NULL,
        FallbackConfiguration     NVARCHAR(MAX) NULL,
        WhatsAppTemplateId        INT           NULL,
        SmsTemplateId             INT           NULL,
        WhatsAppMessageBody       NVARCHAR(MAX) NULL,
        SmsMessageBody            NVARCHAR(MAX) NULL,
        Timezone                  NVARCHAR(60)  NOT NULL CONSTRAINT DF_Campaigns_Timezone DEFAULT ('Asia/Kolkata'),
        ScheduledAt               DATETIME2     NULL,
        RecurrenceRule            NVARCHAR(120) NULL,
        RequiresApproval          BIT           NOT NULL CONSTRAINT DF_Campaigns_ReqApproval DEFAULT (0),
        ApprovedBy                INT           NULL,
        ApprovedAt                DATETIME2     NULL,
        StartedAt                 DATETIME2     NULL,
        PausedAt                  DATETIME2     NULL,
        AccumulatedPausedSeconds  INT           NOT NULL CONSTRAINT DF_Campaigns_PausedSec DEFAULT (0),
        CompletedAt               DATETIME2     NULL,
        CancelledAt               DATETIME2     NULL,
        InitialEstimatedSeconds   INT           NULL,
        TotalMatched              INT           NOT NULL CONSTRAINT DF_Campaigns_Matched DEFAULT (0),
        TotalEligible             INT           NOT NULL CONSTRAINT DF_Campaigns_Eligible DEFAULT (0),
        TotalExcluded             INT           NOT NULL CONSTRAINT DF_Campaigns_Excluded DEFAULT (0),
        TotalNeedsReview          INT           NOT NULL CONSTRAINT DF_Campaigns_Review DEFAULT (0),
        TotalJobs                 INT           NOT NULL CONSTRAINT DF_Campaigns_TotalJobs DEFAULT (0),
        PreflightReportJson       NVARCHAR(MAX) NULL,
        IdempotencyKey            NVARCHAR(120) NULL,
        CreatedBy                 INT           NULL,
        CreatedAt                 DATETIME2     NOT NULL CONSTRAINT DF_Campaigns_CreatedAt DEFAULT (SYSUTCDATETIME()),
        UpdatedAt                 DATETIME2     NOT NULL CONSTRAINT DF_Campaigns_UpdatedAt DEFAULT (SYSUTCDATETIME())
      )
    `);
    console.log("✅ Created table dbo.Campaigns");
  }

  await createIndexIfMissing(
    pool,
    "Campaigns",
    "UQ_Campaigns_IdempotencyKey",
    "CREATE UNIQUE INDEX UQ_Campaigns_IdempotencyKey ON dbo.Campaigns (IdempotencyKey) WHERE IdempotencyKey IS NOT NULL"
  );
  await createIndexIfMissing(
    pool,
    "Campaigns",
    "IX_Campaigns_Status_ScheduledAt",
    "CREATE INDEX IX_Campaigns_Status_ScheduledAt ON dbo.Campaigns (Status, ScheduledAt)"
  );

  /* ------------------------------------------------------------------
   * 6. dbo.CampaignRecipients — Evaluated recipient & exclusion manifest
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "CampaignRecipients"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CampaignRecipients (
        Id                     BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        CampaignId             INT           NOT NULL,
        StudentId              INT           NULL,
        RegistrationNumber     NVARCHAR(100) NULL,
        RecipientName          NVARCHAR(250) NULL,
        RecipientType          NVARCHAR(20)  NOT NULL,
        PhoneNumber            NVARCHAR(30)  NULL,
        StudentClassification  NVARCHAR(50)  NULL,
        EligibilityStatus      NVARCHAR(30)  NOT NULL,
        ExclusionReason        NVARCHAR(300) NULL,
        SelectedChannels       NVARCHAR(40)  NULL,
        PendingAmount          DECIMAL(12,2) NULL,
        DueDate                DATE          NULL,
        VariablesJson          NVARCHAR(MAX) NULL,
        CreatedAt              DATETIME2     NOT NULL CONSTRAINT DF_CampaignRecipients_CreatedAt DEFAULT (SYSUTCDATETIME()),
        CONSTRAINT FK_CampaignRecipients_Campaign FOREIGN KEY (CampaignId)
          REFERENCES dbo.Campaigns (Id) ON DELETE CASCADE
      )
    `);
    console.log("✅ Created table dbo.CampaignRecipients");
  }

  await createIndexIfMissing(
    pool,
    "CampaignRecipients",
    "IX_CampaignRecipients_Campaign_Status",
    "CREATE INDEX IX_CampaignRecipients_Campaign_Status ON dbo.CampaignRecipients (CampaignId, EligibilityStatus)"
  );

  /* ------------------------------------------------------------------
   * 7. dbo.FeeReminderRuns — Monthly / On-demand Fee Eligibility Runs
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "FeeReminderRuns"))) {
    await pool.request().query(`
      CREATE TABLE dbo.FeeReminderRuns (
        Id                    INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        BillingPeriod         NVARCHAR(20)  NOT NULL,
        RunStatus             NVARCHAR(40)  NOT NULL CONSTRAINT DF_FeeReminderRuns_Status DEFAULT ('PENDING_APPROVAL'),
        TotalEvaluated        INT           NOT NULL CONSTRAINT DF_FeeReminderRuns_Eval DEFAULT (0),
        TotalEligible         INT           NOT NULL CONSTRAINT DF_FeeReminderRuns_Elig DEFAULT (0),
        TotalExcluded         INT           NOT NULL CONSTRAINT DF_FeeReminderRuns_Excl DEFAULT (0),
        TotalNeedsReview      INT           NOT NULL CONSTRAINT DF_FeeReminderRuns_Rev DEFAULT (0),
        TotalPendingAmount    DECIMAL(14,2) NOT NULL CONSTRAINT DF_FeeReminderRuns_Amt DEFAULT (0),
        AnalysisSnapshotJson  NVARCHAR(MAX) NULL,
        ExcludedStudentIdsJson NVARCHAR(MAX) NULL,
        ApprovedStudentIdsJson NVARCHAR(MAX) NULL,
        CampaignId            INT           NULL,
        RequireApproval       BIT           NOT NULL CONSTRAINT DF_FeeReminderRuns_ReqApp DEFAULT (1),
        ApprovedBy            INT           NULL,
        ApprovedAt            DATETIME2     NULL,
        CreatedBy             INT           NULL,
        CreatedAt             DATETIME2     NOT NULL CONSTRAINT DF_FeeReminderRuns_CreatedAt DEFAULT (SYSUTCDATETIME()),
        CompletedAt           DATETIME2     NULL
      )
    `);
    console.log("✅ Created table dbo.FeeReminderRuns");
  }

  await createIndexIfMissing(
    pool,
    "FeeReminderRuns",
    "IX_FeeReminderRuns_Period_Status",
    "CREATE INDEX IX_FeeReminderRuns_Period_Status ON dbo.FeeReminderRuns (BillingPeriod, RunStatus, CreatedAt DESC)"
  );

  /* ------------------------------------------------------------------
   * 8. dbo.NotificationQueue — Persistent SQL Server Smart Queue
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "NotificationQueue"))) {
    await pool.request().query(`
      CREATE TABLE dbo.NotificationQueue (
        Id                   BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        NotificationEventId  NVARCHAR(80)  NOT NULL,
        ParentJobId          BIGINT        NULL,
        IsFallback           BIT           NOT NULL CONSTRAINT DF_NotificationQueue_IsFallback DEFAULT (0),
        FallbackReason       NVARCHAR(300) NULL,
        CampaignId           INT           NULL,
        FeeReminderRunId     INT           NULL,
        StudentId            INT           NULL,
        CourseId             INT           NULL,
        RegistrationNumber   NVARCHAR(100) NULL,
        RecipientType        NVARCHAR(20)  NOT NULL,
        RecipientName        NVARCHAR(250) NULL,
        RecipientPhone       NVARCHAR(30)  NOT NULL,
        PurposeCategory      NVARCHAR(40)  NOT NULL CONSTRAINT DF_NotificationQueue_Purpose DEFAULT ('TRANSACTIONAL'),
        Channel              NVARCHAR(20)  NOT NULL,
        Provider             NVARCHAR(20)  NOT NULL,
        MessageTemplateId    INT           NULL,
        MessageTitle         NVARCHAR(250) NULL,
        MessageBody          NVARCHAR(MAX) NOT NULL,
        FallbackAllowed      BIT           NOT NULL CONSTRAINT DF_NotificationQueue_FallbackAllowed DEFAULT (0),
        FallbackChannel      NVARCHAR(20)  NULL,
        FallbackMessageBody  NVARCHAR(MAX) NULL,
        ExpectedPendingAmount DECIMAL(12,2) NULL,
        Status               NVARCHAR(30)  NOT NULL CONSTRAINT DF_NotificationQueue_Status DEFAULT ('PENDING'),
        Priority             INT           NOT NULL CONSTRAINT DF_NotificationQueue_Priority DEFAULT (5),
        ScheduledAt          DATETIME2     NULL,
        RetryCount           INT           NOT NULL CONSTRAINT DF_NotificationQueue_RetryCount DEFAULT (0),
        MaxRetries           INT           NOT NULL CONSTRAINT DF_NotificationQueue_MaxRetries DEFAULT (3),
        NextRetryAt          DATETIME2     NULL,
        LockedAt             DATETIME2     NULL,
        LockedBy             NVARCHAR(120) NULL,
        LockExpiresAt        DATETIME2     NULL,
        IdempotencyKey       NVARCHAR(160) NOT NULL,
        ProviderMessageId    NVARCHAR(160) NULL,
        LastErrorCode        NVARCHAR(80)  NULL,
        LastErrorMessage     NVARCHAR(500) NULL,
        CreatedBy            INT           NULL,
        CreatedAt            DATETIME2     NOT NULL CONSTRAINT DF_NotificationQueue_CreatedAt DEFAULT (SYSUTCDATETIME()),
        UpdatedAt            DATETIME2     NOT NULL CONSTRAINT DF_NotificationQueue_UpdatedAt DEFAULT (SYSUTCDATETIME()),
        SentAt               DATETIME2     NULL,
        DeliveredAt          DATETIME2     NULL
      )
    `);
    console.log("✅ Created table dbo.NotificationQueue");
  }

  await createIndexIfMissing(
    pool,
    "NotificationQueue",
    "UQ_NotificationQueue_IdempotencyKey",
    "CREATE UNIQUE INDEX UQ_NotificationQueue_IdempotencyKey ON dbo.NotificationQueue (IdempotencyKey)"
  );
  await createIndexIfMissing(
    pool,
    "NotificationQueue",
    "IX_NotificationQueue_WorkerClaim",
    "CREATE INDEX IX_NotificationQueue_WorkerClaim ON dbo.NotificationQueue (Channel, Status, Priority DESC, NextRetryAt, ScheduledAt, Id) INCLUDE (CampaignId, LockedAt, LockExpiresAt)"
  );
  await createIndexIfMissing(
    pool,
    "NotificationQueue",
    "IX_NotificationQueue_CampaignId",
    "CREATE INDEX IX_NotificationQueue_CampaignId ON dbo.NotificationQueue (CampaignId, Status, Channel) WHERE CampaignId IS NOT NULL"
  );
  await createIndexIfMissing(
    pool,
    "NotificationQueue",
    "IX_NotificationQueue_StudentHistory",
    "CREATE INDEX IX_NotificationQueue_StudentHistory ON dbo.NotificationQueue (StudentId, CreatedAt DESC) WHERE StudentId IS NOT NULL"
  );
  await createIndexIfMissing(
    pool,
    "NotificationQueue",
    "IX_NotificationQueue_EventId",
    "CREATE INDEX IX_NotificationQueue_EventId ON dbo.NotificationQueue (NotificationEventId)"
  );

  /* ------------------------------------------------------------------
   * 9. dbo.NotificationLogs — Immutable Delivery Attempt Ledger
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "NotificationLogs"))) {
    await pool.request().query(`
      CREATE TABLE dbo.NotificationLogs (
        Id                 BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        NotificationId     BIGINT        NOT NULL,
        CampaignId         INT           NULL,
        Provider           NVARCHAR(30)  NOT NULL,
        Channel            NVARCHAR(20)  NOT NULL,
        AttemptNumber      INT           NOT NULL CONSTRAINT DF_NotificationLogs_Attempt DEFAULT (1),
        RequestTimestamp   DATETIME2     NOT NULL CONSTRAINT DF_NotificationLogs_ReqTs DEFAULT (SYSUTCDATETIME()),
        ResponseTimestamp  DATETIME2     NULL,
        LatencyMs          INT           NULL,
        HttpStatus         INT           NULL,
        Outcome            NVARCHAR(30)  NOT NULL,
        ProviderResponse   NVARCHAR(MAX) NULL,
        ProviderMessageId  NVARCHAR(160) NULL,
        Success            BIT           NOT NULL CONSTRAINT DF_NotificationLogs_Success DEFAULT (0),
        ErrorCode          NVARCHAR(80)  NULL,
        ErrorMessage       NVARCHAR(500) NULL,
        CONSTRAINT FK_NotificationLogs_Queue FOREIGN KEY (NotificationId)
          REFERENCES dbo.NotificationQueue (Id) ON DELETE CASCADE
      )
    `);
    console.log("✅ Created table dbo.NotificationLogs");
  }

  await createIndexIfMissing(
    pool,
    "NotificationLogs",
    "IX_NotificationLogs_NotificationId",
    "CREATE INDEX IX_NotificationLogs_NotificationId ON dbo.NotificationLogs (NotificationId, AttemptNumber)"
  );

  /* ------------------------------------------------------------------
   * 10. dbo.CommunicationAuditLogs — Administrative Action Audit Trail
   * ------------------------------------------------------------------ */
  if (!(await tableExists(pool, "CommunicationAuditLogs"))) {
    await pool.request().query(`
      CREATE TABLE dbo.CommunicationAuditLogs (
        Id             BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        ActorUserId    INT           NULL,
        ActorUserName  NVARCHAR(150) NULL,
        ActionType     NVARCHAR(80)  NOT NULL,
        EntityType     NVARCHAR(60)  NOT NULL,
        EntityId       NVARCHAR(80)  NULL,
        Summary        NVARCHAR(400) NULL,
        DetailsJson    NVARCHAR(MAX) NULL,
        IpAddress      NVARCHAR(60)  NULL,
        CreatedAt      DATETIME2     NOT NULL CONSTRAINT DF_CommAuditLogs_CreatedAt DEFAULT (SYSUTCDATETIME())
      )
    `);
    console.log("✅ Created table dbo.CommunicationAuditLogs");
  }

  await createIndexIfMissing(
    pool,
    "CommunicationAuditLogs",
    "IX_CommAuditLogs_CreatedAt",
    "CREATE INDEX IX_CommAuditLogs_CreatedAt ON dbo.CommunicationAuditLogs (CreatedAt DESC)"
  );

  /* ------------------------------------------------------------------
   * Seed Default Settings, Component Health Rows & System Templates
   * ------------------------------------------------------------------ */
  for (const [key, val] of Object.entries(DEFAULT_SYSTEM_SETTINGS)) {
    await pool
      .request()
      .input("key", key)
      .input("json", JSON.stringify(val))
      .query(`
        IF NOT EXISTS (SELECT 1 FROM dbo.CommSystemSettings WHERE SettingKey = @key)
        BEGIN
          INSERT INTO dbo.CommSystemSettings (SettingKey, SettingJson)
          VALUES (@key, @json)
        END
      `);
  }

  for (const compId of Object.values(COMPONENT_IDS)) {
    const initialStatus =
      compId === COMPONENT_IDS.SQL_SERVER || compId === COMPONENT_IDS.INTERNAL_API
        ? CONNECTION_STATES.CONNECTED
        : CONNECTION_STATES.UNKNOWN;

    await pool
      .request()
      .input("compId", compId)
      .input("status", initialStatus)
      .input("circuit", CIRCUIT_STATES.CLOSED)
      .query(`
        IF NOT EXISTS (SELECT 1 FROM dbo.CommGatewayHealth WHERE ComponentId = @compId)
        BEGIN
          INSERT INTO dbo.CommGatewayHealth (ComponentId, Status, CircuitState)
          VALUES (@compId, @status, @circuit)
        END
      `);
  }

  for (const tpl of DEFAULT_TEMPLATES) {
    await pool
      .request()
      .input("code", tpl.TemplateCode)
      .input("name", tpl.TemplateName)
      .input("category", tpl.TemplateCategory)
      .input("channel", tpl.Channel)
      .input("content", tpl.MessageContent)
      .input("isSystem", tpl.IsSystem)
      .query(`
        IF NOT EXISTS (SELECT 1 FROM dbo.MessageTemplates WHERE TemplateCode = @code)
        BEGIN
          INSERT INTO dbo.MessageTemplates (
            TemplateCode, TemplateName, TemplateCategory, Channel, MessageContent, IsSystem, IsActive
          )
          VALUES (@code, @name, @category, @channel, @content, @isSystem, 1)
        END
      `);
  }
}

module.exports = { ensureCommunicationSchema, DEFAULT_TEMPLATES };
