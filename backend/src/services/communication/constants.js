/**
 * CITN Communication, Notification & Automation Platform
 * Domain constants, enums, fallback matrix defaults, and template categories.
 *
 * Compatible with Microsoft SQL Server 2025 + Express/Next.js architecture.
 */

const CHANNELS = Object.freeze({
  WHATSAPP: "WHATSAPP",
  SMS: "SMS",
  BOTH: "BOTH",
});

const PROVIDERS = Object.freeze({
  OPENWA: "OPENWA",
  TEXTBEE: "TEXTBEE",
});

const RECIPIENT_TYPES = Object.freeze({
  STUDENT: "STUDENT",
  PARENT: "PARENT",
  BOTH: "BOTH",
  MANUAL: "MANUAL",
});

const COMPONENT_IDS = Object.freeze({
  SQL_SERVER: "SQL_SERVER",
  OPENWA: "OPENWA",
  TEXTBEE: "TEXTBEE",
  WORKER: "WORKER",
  INTERNAL_API: "INTERNAL_API",
});

const CONNECTION_STATES = Object.freeze({
  CONNECTED: "CONNECTED",
  DISCONNECTED: "DISCONNECTED",
  CONNECTING: "CONNECTING",
  DEGRADED: "DEGRADED",
  AUTHENTICATION_ERROR: "AUTHENTICATION_ERROR",
  RATE_LIMITED: "RATE_LIMITED",
  UNKNOWN: "UNKNOWN",
});

const CIRCUIT_STATES = Object.freeze({
  CLOSED: "CLOSED",
  OPEN: "OPEN",
  HALF_OPEN: "HALF_OPEN",
});

const JOB_STATUSES = Object.freeze({
  PENDING: "PENDING",
  SCHEDULED: "SCHEDULED",
  PROCESSING: "PROCESSING",
  ACCEPTED: "ACCEPTED",
  DELIVERED: "DELIVERED",
  AMBIGUOUS: "AMBIGUOUS",
  RETRYING: "RETRYING",
  FALLBACK_TRIGGERED: "FALLBACK_TRIGGERED",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
  SKIPPED_RECONCILED: "SKIPPED_RECONCILED",
});

const CAMPAIGN_STATES = Object.freeze({
  DRAFT: "DRAFT",
  VALIDATING: "VALIDATING",
  READY: "READY",
  SCHEDULED: "SCHEDULED",
  QUEUED: "QUEUED",
  RUNNING: "RUNNING",
  PAUSED: "PAUSED",
  DEGRADED: "DEGRADED",
  COMPLETED: "COMPLETED",
  COMPLETED_WITH_ERRORS: "COMPLETED_WITH_ERRORS",
  CANCELLED: "CANCELLED",
  FAILED: "FAILED",
});

const PURPOSE_CATEGORIES = Object.freeze({
  REGISTRATION: "REGISTRATION",
  TRANSACTIONAL: "TRANSACTIONAL",
  ACADEMIC: "ACADEMIC",
  FEE_REMINDER: "FEE_REMINDER",
  FESTIVAL: "FESTIVAL",
  PROMOTIONAL: "PROMOTIONAL",
});

const TEMPLATE_CATEGORIES = Object.freeze({
  REGISTRATION_CONFIRMATION: "Registration Confirmation",
  FEE_REMINDER: "Fee Reminder",
  PAYMENT_ACKNOWLEDGEMENT: "Payment Acknowledgement",
  COURSE_ASSIGNMENT: "Course Assignment",
  TEST_ANNOUNCEMENT: "Test Announcement",
  ATTENDANCE_ALERT: "Attendance Alert",
  FESTIVAL_WISHES: "Festival Wishes",
  HOLIDAY_NOTICE: "Holiday Notice",
  GENERAL_ANNOUNCEMENT: "General Announcement",
  CUSTOM_MESSAGE: "Custom Message",
});

const STUDENT_CLASSIFICATIONS = Object.freeze({
  ACTIVE: "ACTIVE",
  NEW_ENROLLMENT: "NEW_ENROLLMENT",
  COURSE_NOT_ASSIGNED: "COURSE_NOT_ASSIGNED",
  INACTIVE: "INACTIVE",
  ACTIVITY_REVIEW_REQUIRED: "ACTIVITY_REVIEW_REQUIRED",
  WITHDRAWN: "WITHDRAWN",
  COMPLETED: "COMPLETED",
  ON_HOLD: "ON_HOLD",
});

const ELIGIBILITY_STATUSES = Object.freeze({
  ELIGIBLE: "ELIGIBLE",
  EXCLUDED: "EXCLUDED",
  NEEDS_REVIEW: "NEEDS_REVIEW",
});

const SUPPORTED_PLACEHOLDERS = Object.freeze([
  "studentName",
  "registrationNumber",
  "parentName",
  "courseName",
  "batchName",
  "pendingAmount",
  "dueDate",
  "paymentMonth",
  "testDate",
  "instituteName",
  "adminContact",
]);

/**
 * Default system configuration persisted in dbo.CommSystemSettings.
 * Initial WhatsApp test parameters match Part 8.1:
 *   batchSize: 5, interMessageDelaySec: 15, batchBreakSec: 60, maxConcurrent: 1
 */
const DEFAULT_SYSTEM_SETTINGS = Object.freeze({
  general: {
    instituteName: "CITN Institute",
    adminContact: "+91-8700971745",
    defaultTimezone: process.env.DEFAULT_TIMEZONE || "Asia/Kolkata",
    defaultCountryCode: "+91",
  },
  registrationAutomation: {
    enabled: true,
    sendStudentWhatsApp: true,
    sendStudentSMS: true,
    sendParentWhatsApp: true,
    sendParentSMS: true,
    parentContactPreference: "FATHER_THEN_MOTHER", // FATHER_THEN_MOTHER | MOTHER_THEN_FATHER | BOTH_PARENTS
  },
  whatsappRateLimit: {
    batchSize: 5,
    interMessageDelaySec: 15,
    batchBreakSec: 60,
    maxConcurrent: 1,
    maxCampaignSize: 1000,
    maxRetries: 3,
    retryDelaySec: 120,
    operationalWindowEnabled: true,
    operationalStartHour: 8, // 08:00 Asia/Kolkata
    operationalEndHour: 21,  // 21:00 Asia/Kolkata
    avgProviderOverheadMs: 1200,
  },
  smsRateLimit: {
    batchSize: 20,
    interMessageDelaySec: 3,
    batchBreakSec: 15,
    maxConcurrent: 1,
    maxCampaignSize: 2500,
    maxRetries: 3,
    retryDelaySec: 90,
    operationalWindowEnabled: true,
    operationalStartHour: 8,
    operationalEndHour: 21,
    avgProviderOverheadMs: 800,
    dltEnforced: false,
    defaultSenderId: "CITNIN",
  },
  fallbackMatrix: {
    enableSmsFallbackOnWhatsAppFailure:
      process.env.SMS_FALLBACK_ENABLED !== undefined
        ? process.env.SMS_FALLBACK_ENABLED === "true"
        : true,
    enableWhatsAppFallbackOnSmsFailure:
      process.env.WHATSAPP_FALLBACK_ENABLED !== undefined
        ? process.env.WHATSAPP_FALLBACK_ENABLED === "true"
        : false,
    defaultFallbackChannel: "SMS",
    maxFallbackAttempts: 1,
    fallbackDelaySec: 30,
    requireAdminApprovalForFallback: false,
    // Per-purpose fallback permission (Part 4.7: never auto-fallback promotional/fee without explicit permission)
    allowedPurposes: {
      REGISTRATION: { whatsappToSms: true, smsToWhatsapp: true },
      TRANSACTIONAL: { whatsappToSms: true, smsToWhatsapp: false },
      ACADEMIC: { whatsappToSms: true, smsToWhatsapp: false },
      FEE_REMINDER: { whatsappToSms: false, smsToWhatsapp: false },
      FESTIVAL: { whatsappToSms: false, smsToWhatsapp: false },
      PROMOTIONAL: { whatsappToSms: false, smsToWhatsapp: false },
    },
  },
  circuitBreaker: {
    failureThreshold: 3,
    resetTimeoutSec: 60,
    halfOpenMaxAttempts: 1,
  },
  worker: {
    enabled: process.env.NOTIFICATION_WORKER_ENABLED !== "false",
    pollIntervalMs: Number(process.env.NOTIFICATION_WORKER_POLL_INTERVAL) || 5000,
    lockTimeoutSec: 180,
    heartbeatIntervalMs: 10000,
    workerStaleThresholdSec: 45,
    dbBackoffInitialMs: 2000,
    dbBackoffMaxMs: 60000,
  },
  feeAutomation: {
    requireAdminApproval: true,
    newEnrollmentGraceDays: 15,
    inactivityReviewDays: 60,
    defaultInstallmentDueDay: 10, // 10th of each month
    monthlyAutoEvaluationEnabled: false,
    monthlyEvaluationDay: 5,
    reconcileBeforeDispatch: true,
  },
});

module.exports = {
  CHANNELS,
  PROVIDERS,
  RECIPIENT_TYPES,
  COMPONENT_IDS,
  CONNECTION_STATES,
  CIRCUIT_STATES,
  JOB_STATUSES,
  CAMPAIGN_STATES,
  PURPOSE_CATEGORIES,
  TEMPLATE_CATEGORIES,
  STUDENT_CLASSIFICATIONS,
  ELIGIBILITY_STATUSES,
  SUPPORTED_PLACEHOLDERS,
  DEFAULT_SYSTEM_SETTINGS,
};
