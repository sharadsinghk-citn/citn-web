-- =============================================================================
-- CITN INSTITUTE — COMMUNICATION, NOTIFICATION & AUTOMATION PLATFORM
-- Standalone Idempotent SQL Server 2025 Migration Script
--
-- Safe to run multiple times in SSMS / sqlcmd against the CITN database.
-- Strictly additive: does NOT alter or drop any existing student, course,
-- attendance, marks, or fee tables.
-- =============================================================================

SET NOCOUNT ON;

-- 1. dbo.CommSystemSettings
IF OBJECT_ID('dbo.CommSystemSettings', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.CommSystemSettings (
    SettingKey    NVARCHAR(100) NOT NULL PRIMARY KEY,
    SettingJson   NVARCHAR(MAX) NOT NULL,
    Description   NVARCHAR(300) NULL,
    UpdatedBy     INT           NULL,
    UpdatedAt     DATETIME2     NOT NULL CONSTRAINT DF_CommSystemSettings_UpdatedAt DEFAULT (SYSUTCDATETIME())
  );
END;

-- 2. dbo.CommGatewayHealth
IF OBJECT_ID('dbo.CommGatewayHealth', 'U') IS NULL
BEGIN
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
  );
END;

-- 3. dbo.MessageTemplates
IF OBJECT_ID('dbo.MessageTemplates', 'U') IS NULL
BEGIN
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
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_MessageTemplates_Code' AND object_id = OBJECT_ID('dbo.MessageTemplates'))
  CREATE UNIQUE INDEX UQ_MessageTemplates_Code ON dbo.MessageTemplates (TemplateCode) WHERE TemplateCode IS NOT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_MessageTemplates_Category_Active' AND object_id = OBJECT_ID('dbo.MessageTemplates'))
  CREATE INDEX IX_MessageTemplates_Category_Active ON dbo.MessageTemplates (TemplateCategory, Channel, IsActive);

-- 4. dbo.CommunicationPreferences
IF OBJECT_ID('dbo.CommunicationPreferences', 'U') IS NULL
BEGIN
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
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_CommPrefs_Phone_Type' AND object_id = OBJECT_ID('dbo.CommunicationPreferences'))
  CREATE INDEX IX_CommPrefs_Phone_Type ON dbo.CommunicationPreferences (PhoneNumber, RecipientType) INCLUDE (StudentId, SMSConsent, WhatsAppConsent, OptOutStatus);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_CommPrefs_StudentId' AND object_id = OBJECT_ID('dbo.CommunicationPreferences'))
  CREATE INDEX IX_CommPrefs_StudentId ON dbo.CommunicationPreferences (StudentId) WHERE StudentId IS NOT NULL;

-- 5. dbo.Campaigns
IF OBJECT_ID('dbo.Campaigns', 'U') IS NULL
BEGIN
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
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_Campaigns_IdempotencyKey' AND object_id = OBJECT_ID('dbo.Campaigns'))
  CREATE UNIQUE INDEX UQ_Campaigns_IdempotencyKey ON dbo.Campaigns (IdempotencyKey) WHERE IdempotencyKey IS NOT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Campaigns_Status_ScheduledAt' AND object_id = OBJECT_ID('dbo.Campaigns'))
  CREATE INDEX IX_Campaigns_Status_ScheduledAt ON dbo.Campaigns (Status, ScheduledAt);

-- 6. dbo.CampaignRecipients
IF OBJECT_ID('dbo.CampaignRecipients', 'U') IS NULL
BEGIN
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
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_CampaignRecipients_Campaign_Status' AND object_id = OBJECT_ID('dbo.CampaignRecipients'))
  CREATE INDEX IX_CampaignRecipients_Campaign_Status ON dbo.CampaignRecipients (CampaignId, EligibilityStatus);

-- 7. dbo.FeeReminderRuns
IF OBJECT_ID('dbo.FeeReminderRuns', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.FeeReminderRuns (
    Id                     INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    BillingPeriod          NVARCHAR(20)  NOT NULL,
    RunStatus              NVARCHAR(40)  NOT NULL CONSTRAINT DF_FeeReminderRuns_Status DEFAULT ('PENDING_APPROVAL'),
    TotalEvaluated         INT           NOT NULL CONSTRAINT DF_FeeReminderRuns_Eval DEFAULT (0),
    TotalEligible          INT           NOT NULL CONSTRAINT DF_FeeReminderRuns_Elig DEFAULT (0),
    TotalExcluded          INT           NOT NULL CONSTRAINT DF_FeeReminderRuns_Excl DEFAULT (0),
    TotalNeedsReview       INT           NOT NULL CONSTRAINT DF_FeeReminderRuns_Rev DEFAULT (0),
    TotalPendingAmount     DECIMAL(14,2) NOT NULL CONSTRAINT DF_FeeReminderRuns_Amt DEFAULT (0),
    AnalysisSnapshotJson   NVARCHAR(MAX) NULL,
    ExcludedStudentIdsJson NVARCHAR(MAX) NULL,
    ApprovedStudentIdsJson NVARCHAR(MAX) NULL,
    CampaignId             INT           NULL,
    RequireApproval        BIT           NOT NULL CONSTRAINT DF_FeeReminderRuns_ReqApp DEFAULT (1),
    ApprovedBy             INT           NULL,
    ApprovedAt             DATETIME2     NULL,
    CreatedBy              INT           NULL,
    CreatedAt              DATETIME2     NOT NULL CONSTRAINT DF_FeeReminderRuns_CreatedAt DEFAULT (SYSUTCDATETIME()),
    CompletedAt            DATETIME2     NULL
  );
END;

-- 8. dbo.NotificationQueue
IF OBJECT_ID('dbo.NotificationQueue', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.NotificationQueue (
    Id                    BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    NotificationEventId   NVARCHAR(80)  NOT NULL,
    ParentJobId           BIGINT        NULL,
    IsFallback            BIT           NOT NULL CONSTRAINT DF_NotificationQueue_IsFallback DEFAULT (0),
    FallbackReason        NVARCHAR(300) NULL,
    CampaignId            INT           NULL,
    FeeReminderRunId      INT           NULL,
    StudentId             INT           NULL,
    CourseId              INT           NULL,
    RegistrationNumber    NVARCHAR(100) NULL,
    RecipientType         NVARCHAR(20)  NOT NULL,
    RecipientName         NVARCHAR(250) NULL,
    RecipientPhone        NVARCHAR(30)  NOT NULL,
    PurposeCategory       NVARCHAR(40)  NOT NULL CONSTRAINT DF_NotificationQueue_Purpose DEFAULT ('TRANSACTIONAL'),
    Channel               NVARCHAR(20)  NOT NULL,
    Provider              NVARCHAR(20)  NOT NULL,
    MessageTemplateId     INT           NULL,
    MessageTitle          NVARCHAR(250) NULL,
    MessageBody           NVARCHAR(MAX) NOT NULL,
    FallbackAllowed       BIT           NOT NULL CONSTRAINT DF_NotificationQueue_FallbackAllowed DEFAULT (0),
    FallbackChannel       NVARCHAR(20)  NULL,
    FallbackMessageBody   NVARCHAR(MAX) NULL,
    ExpectedPendingAmount DECIMAL(12,2) NULL,
    Status                NVARCHAR(30)  NOT NULL CONSTRAINT DF_NotificationQueue_Status DEFAULT ('PENDING'),
    Priority              INT           NOT NULL CONSTRAINT DF_NotificationQueue_Priority DEFAULT (5),
    ScheduledAt           DATETIME2     NULL,
    RetryCount            INT           NOT NULL CONSTRAINT DF_NotificationQueue_RetryCount DEFAULT (0),
    MaxRetries            INT           NOT NULL CONSTRAINT DF_NotificationQueue_MaxRetries DEFAULT (3),
    NextRetryAt           DATETIME2     NULL,
    LockedAt              DATETIME2     NULL,
    LockedBy              NVARCHAR(120) NULL,
    LockExpiresAt         DATETIME2     NULL,
    IdempotencyKey        NVARCHAR(160) NOT NULL,
    ProviderMessageId     NVARCHAR(160) NULL,
    LastErrorCode         NVARCHAR(80)  NULL,
    LastErrorMessage      NVARCHAR(500) NULL,
    CreatedBy             INT           NULL,
    CreatedAt             DATETIME2     NOT NULL CONSTRAINT DF_NotificationQueue_CreatedAt DEFAULT (SYSUTCDATETIME()),
    UpdatedAt             DATETIME2     NOT NULL CONSTRAINT DF_NotificationQueue_UpdatedAt DEFAULT (SYSUTCDATETIME()),
    SentAt                DATETIME2     NULL,
    DeliveredAt           DATETIME2     NULL
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UQ_NotificationQueue_IdempotencyKey' AND object_id = OBJECT_ID('dbo.NotificationQueue'))
  CREATE UNIQUE INDEX UQ_NotificationQueue_IdempotencyKey ON dbo.NotificationQueue (IdempotencyKey);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_NotificationQueue_WorkerClaim' AND object_id = OBJECT_ID('dbo.NotificationQueue'))
  CREATE INDEX IX_NotificationQueue_WorkerClaim ON dbo.NotificationQueue (Channel, Status, Priority DESC, NextRetryAt, ScheduledAt, Id) INCLUDE (CampaignId, LockedAt, LockExpiresAt);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_NotificationQueue_CampaignId' AND object_id = OBJECT_ID('dbo.NotificationQueue'))
  CREATE INDEX IX_NotificationQueue_CampaignId ON dbo.NotificationQueue (CampaignId, Status, Channel) WHERE CampaignId IS NOT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_NotificationQueue_StudentHistory' AND object_id = OBJECT_ID('dbo.NotificationQueue'))
  CREATE INDEX IX_NotificationQueue_StudentHistory ON dbo.NotificationQueue (StudentId, CreatedAt DESC) WHERE StudentId IS NOT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_NotificationQueue_EventId' AND object_id = OBJECT_ID('dbo.NotificationQueue'))
  CREATE INDEX IX_NotificationQueue_EventId ON dbo.NotificationQueue (NotificationEventId);

-- 9. dbo.NotificationLogs
IF OBJECT_ID('dbo.NotificationLogs', 'U') IS NULL
BEGIN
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
  );
END;

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_NotificationLogs_NotificationId' AND object_id = OBJECT_ID('dbo.NotificationLogs'))
  CREATE INDEX IX_NotificationLogs_NotificationId ON dbo.NotificationLogs (NotificationId, AttemptNumber);

-- 10. dbo.CommunicationAuditLogs
IF OBJECT_ID('dbo.CommunicationAuditLogs', 'U') IS NULL
BEGIN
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
  );
END;
