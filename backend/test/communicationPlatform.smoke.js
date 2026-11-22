/* eslint-disable */
/**
 * Comprehensive Automated Smoke & Resilience Suite for CITN Communication Platform
 * Covers all 32 mandatory scenarios:
 *  1. Phone normalization (+91 E.164) & GSM-7 / UCS-2 multi-segment SMS estimation
 *  2. Template placeholder validation & missing variable safety check
 *  3. Transactional Student Registration Notifications (CITN/YY/NNNN + 4 jobs: Student WA/SMS + Parent WA/SMS)
 *  4. Registration SQL transaction rollback leaves ZERO orphan student or queue jobs
 *  5. SQL Server outage during registration returns HTTP 503 Service Unavailable
 *  6. Registration when both gateways are offline still saves student & queues PENDING jobs
 *  7. Standalone NotificationWorker claims & dispatches queued registration jobs via OpenWA & TextBee
 *  8. Individual messaging to existing student (WA + SMS)
 *  9. Individual messaging to custom 10-digit Indian mobile number
 * 10. Deduplication when Student & Parent share the exact same mobile number
 * 11. Invalid contact number exclusion with explicit audit reason
 * 12. Fee Pending Detection — Verified active fee-pending student is ELIGIBLE
 * 13. Newly admitted student within grace period is protected & EXCLUDED
 * 14. Student with missing StudentCourse fee schedule is routed to NEEDS_REVIEW (never assumed unpaid)
 * 15. Withdrawn/inactive and fully paid students are EXCLUDED from fee reminders
 * 16. Long-inactive student (>60d) with pending fee is routed to ACTIVITY_REVIEW_REQUIRED -> NEEDS_REVIEW
 * 17. Monthly Fee Reminder Run defaults to PENDING_APPROVAL (requires admin approval)
 * 18. Admin approval activates Fee Reminder Campaign & materializes queue jobs
 * 19. Pre-dispatch live payment reconciliation skips queued fee reminder when student pays before send
 * 20. Fee Reminder Cooldown blocks re-reminding a student within cooldown window
 * 21. Global Opt-Out / Channel DND strictly blocks campaign & fallback targeting
 * 22. Future-scheduled Festival Campaign enters SCHEDULED state without premature sending
 * 23. Live Campaign Pause, Resume & Cancel Remaining transition campaign & jobs cleanly
 * 24. Consent-Aware Automatic Fallback (OpenWA offline -> auto-queues & delivers concise SMS via TextBee)
 * 25. Provider HTTP 429 RATE_LIMITED auto-pauses active campaign & opens circuit breaker
 * 26. Post-transmit ambiguous timeout marks job AMBIGUOUS (never blind-retried!) + Admin Manual Reconcile
 * 27. Stale PROCESSING worker lock recovery after simulated worker crash
 * 28. Worker survives SQL Server disconnect with exponential backoff & auto-recovers on reconnect
 * 29. 10-Point Preflight Checker blocks immediate launch when all selected gateways are offline
 * 30. Sending Time Estimation Engine computes realistic channel-specific & parallel completion ETA
 * 31. Campaign CSV Report Export streams valid UTF-8 CSV attachment
 * 32. RBAC strictly blocks non-admins from Admin Center & cross-student history while allowing self history
 *
 * ZERO real WhatsApp or SMS messages are transmitted.
 */

const express = require("express");
const mssql = require("mssql");
const {
  CHANNELS,
  PROVIDERS,
  COMPONENT_IDS,
  CONNECTION_STATES,
  CAMPAIGN_STATES,
  JOB_STATUSES,
  DEFAULT_SYSTEM_SETTINGS,
} = require("../src/services/communication/constants");
const { DEFAULT_TEMPLATES } = require("../src/scripts/ensureCommunicationSchema");

// ============================================================================
// 1. STATEFUL IN-MEMORY SQL SERVER + TRANSACTION MOCK
// ============================================================================
const state = {
  sqlOffline: false,
  failUserInsertForRollbackTest: false,
  nextStudentId: 100,
  nextUserId: 200,
  nextMapId: 1,
  nextCampaignId: 1,
  nextRecipientId: 1,
  nextQueueId: 1,
  nextLogId: 1,
  nextTemplateId: 1,
  nextPrefId: 1,
  nextRunId: 1,
  nextAuditId: 1,

  courses: [
    { CourseId: 1, CourseName: "Diploma in Computer Applications (DCA)", CourseFees: 12000, CourseDuration: 12, Active: 1 },
    { CourseId: 2, CourseName: "Advanced Excel & Tally Prime", CourseFees: 8000, CourseDuration: 6, Active: 1 },
  ],
  batches: [
    { TimeTableId: 1, CourseId: 1, FromTime: "09:00", ToTime: "11:00", FromAMPM: "AM", ToAMPM: "AM", Active: 1 },
  ],
  students: [],
  users: [],
  studentCourseMap: [],
  studentCourseLedger: [],
  studentCourseFees: [],
  studentTimeTable: [],
  attendance: [],
  marks: [],

  settings: [
    { SettingKey: "general", SettingJson: JSON.stringify(DEFAULT_SYSTEM_SETTINGS.general) },
    { SettingKey: "whatsappRateLimit", SettingJson: JSON.stringify({ ...DEFAULT_SYSTEM_SETTINGS.whatsappRateLimit, operationalWindowEnabled: false }) },
    { SettingKey: "smsRateLimit", SettingJson: JSON.stringify({ ...DEFAULT_SYSTEM_SETTINGS.smsRateLimit, operationalWindowEnabled: false }) },
    { SettingKey: "fallbackMatrix", SettingJson: JSON.stringify({ ...DEFAULT_SYSTEM_SETTINGS.fallbackMatrix, fallbackDelaySec: 0 }) },
    { SettingKey: "circuitBreaker", SettingJson: JSON.stringify(DEFAULT_SYSTEM_SETTINGS.circuitBreaker) },
    { SettingKey: "registrationAutomation", SettingJson: JSON.stringify(DEFAULT_SYSTEM_SETTINGS.registrationAutomation) },
    { SettingKey: "feeAutomation", SettingJson: JSON.stringify({ ...DEFAULT_SYSTEM_SETTINGS.feeAutomation, defaultInstallmentDueDay: 1 }) },
    { SettingKey: "worker", SettingJson: JSON.stringify(DEFAULT_SYSTEM_SETTINGS.worker) },
  ],

  templates: DEFAULT_TEMPLATES.map((t, idx) => ({
    Id: idx + 1,
    TemplateCode: t.TemplateCode,
    TemplateName: t.TemplateName,
    TemplateCategory: t.TemplateCategory,
    Channel: t.Channel,
    MessageContent: t.MessageContent,
    DltTemplateId: null,
    DltSenderId: null,
    IsSystem: 1,
    IsActive: 1,
    CreatedBy: null,
    CreatedAt: new Date(),
    UpdatedAt: new Date(),
  })),

  campaigns: [],
  campaignRecipients: [],
  queue: [],
  logs: [],
  preferences: [],
  gatewayHealth: [
    { ComponentId: COMPONENT_IDS.SQL_SERVER, ComponentName: "Microsoft SQL Server", Status: CONNECTION_STATES.CONNECTED, CircuitState: "CLOSED", ConsecutiveFailures: 0, LastCheckAt: new Date(), LastSuccessAt: new Date() },
    { ComponentId: COMPONENT_IDS.OPENWA, ComponentName: "OpenWA Gateway", Status: CONNECTION_STATES.CONNECTED, CircuitState: "CLOSED", ConsecutiveFailures: 0, LastCheckAt: new Date(), LastSuccessAt: new Date() },
    { ComponentId: COMPONENT_IDS.TEXTBEE, ComponentName: "TextBee SMS Gateway", Status: CONNECTION_STATES.CONNECTED, CircuitState: "CLOSED", ConsecutiveFailures: 0, LastCheckAt: new Date(), LastSuccessAt: new Date() },
    { ComponentId: COMPONENT_IDS.WORKER, ComponentName: "Notification Worker", Status: CONNECTION_STATES.CONNECTED, CircuitState: "CLOSED", ConsecutiveFailures: 0, LastCheckAt: new Date(), LastSuccessAt: new Date(), LastWorkerHeartbeatAt: new Date() },
  ],
  feeRuns: [],
  auditLogs: [],
};
state.nextTemplateId = state.templates.length + 1;

function seedBaselineStudents() {
  const daysAgo = (d) => new Date(Date.now() - d * 86400000);

  // Student 1: Active, >30 days old, verified pending fee ₹5,000, recent attendance -> ELIGIBLE
  state.students.push({
    StudentId: 1,
    RegistrationNumber: "CITN/26/0001",
    StudentFirstName: "Aarav",
    StudentLastName: "Verma",
    ContactNo: "9810011111",
    FathersName: "Rajesh Verma",
    FathersMobileNo: "9810011112",
    MothersName: "Sunita Verma",
    MothersMobileNo: "",
    EmailId: "aarav@example.com",
    BranchName: "Main Campus",
    Doj: daysAgo(60),
    CreatedOn: daysAgo(60),
    Status: 1,
    Active: 1,
  });
  state.studentCourseMap.push({ StudentCourseMapId: state.nextMapId++, StudentId: 1, CourseId: 1, Active: 1 });
  state.studentCourseLedger.push({ StudentId: 1, CourseId: 1, TotalFee: 12000, CourseCompleted: 0, CreatedOn: daysAgo(60), Active: 1 });
  state.studentCourseFees.push({ StudentId: 1, CourseId: 1, CourseFees: 7000, Discount: 0, ReceivedDate: daysAgo(35), Active: 1 });
  state.attendance.push({ StudentId: 1, AttendanceDate: daysAgo(5), Active: 1 });

  // Student 2: Brand-new admission (3 days ago) with no finalized fee schedule -> NEW_ENROLLMENT (Grace Protected)
  state.students.push({
    StudentId: 2,
    RegistrationNumber: "CITN/26/0002",
    StudentFirstName: "Priya",
    StudentLastName: "Nair",
    ContactNo: "9810022221",
    FathersName: "Suresh Nair",
    FathersMobileNo: "9810022222",
    BranchName: "Main Campus",
    Doj: daysAgo(3),
    CreatedOn: daysAgo(3),
    Status: 1,
    Active: 1,
  });
  state.studentCourseMap.push({ StudentCourseMapId: state.nextMapId++, StudentId: 2, CourseId: 1, Active: 1 });

  // Student 3: Active student (>45d) with assigned course map, NO StudentCourse fee ledger -> NEEDS_REVIEW
  state.students.push({
    StudentId: 3,
    RegistrationNumber: "CITN/26/0003",
    StudentFirstName: "Kabir",
    StudentLastName: "Mehta",
    ContactNo: "9810033331",
    FathersName: "Anil Mehta",
    FathersMobileNo: "9810033332",
    BranchName: "Main Campus",
    Doj: daysAgo(45),
    CreatedOn: daysAgo(45),
    Status: 1,
    Active: 1,
  });
  state.studentCourseMap.push({ StudentCourseMapId: state.nextMapId++, StudentId: 3, CourseId: 2, Active: 1 });
  state.attendance.push({ StudentId: 3, AttendanceDate: daysAgo(4), Active: 1 });

  // Student 4: Withdrawn / Inactive student (Active=0, Status=0) with unpaid ledger -> WITHDRAWN -> EXCLUDED
  state.students.push({
    StudentId: 4,
    RegistrationNumber: "CITN/26/0004",
    StudentFirstName: "Rohan",
    StudentLastName: "Das",
    ContactNo: "9810044441",
    FathersName: "Mohan Das",
    FathersMobileNo: "9810044442",
    Doj: daysAgo(120),
    CreatedOn: daysAgo(120),
    Status: 0,
    Active: 0,
  });
  state.studentCourseLedger.push({ StudentId: 4, CourseId: 1, TotalFee: 12000, CourseCompleted: 0, CreatedOn: daysAgo(120), Active: 1 });

  // Student 5: Fully paid active student (also shares phone between Student & Parent for deduplication test) -> EXCLUDED from fee reminders
  state.students.push({
    StudentId: 5,
    RegistrationNumber: "CITN/26/0005",
    StudentFirstName: "Neha",
    StudentLastName: "Gupta",
    ContactNo: "9810055551",
    FathersName: "Vikas Gupta",
    FathersMobileNo: "9810055551", // identical phone to test deduplication
    Doj: daysAgo(80),
    CreatedOn: daysAgo(80),
    Status: 1,
    Active: 1,
  });
  state.studentCourseMap.push({ StudentCourseMapId: state.nextMapId++, StudentId: 5, CourseId: 2, Active: 1 });
  state.studentCourseLedger.push({ StudentId: 5, CourseId: 2, TotalFee: 8000, CourseCompleted: 0, CreatedOn: daysAgo(80), Active: 1 });
  state.studentCourseFees.push({ StudentId: 5, CourseId: 2, CourseFees: 8000, Discount: 0, ReceivedDate: daysAgo(50), Active: 1 });
  state.attendance.push({ StudentId: 5, AttendanceDate: daysAgo(2), Active: 1 });

  // Student 6: Long-inactive student (>140 days no attendance/payment/marks) with pending fee -> ACTIVITY_REVIEW_REQUIRED -> NEEDS_REVIEW
  state.students.push({
    StudentId: 6,
    RegistrationNumber: "CITN/26/0006",
    StudentFirstName: "Vikram",
    StudentLastName: "Rao",
    ContactNo: "9810066661",
    FathersName: "Prakash Rao",
    FathersMobileNo: "9810066662",
    Doj: daysAgo(150),
    CreatedOn: daysAgo(150),
    Status: 1,
    Active: 1,
  });
  state.studentCourseMap.push({ StudentCourseMapId: state.nextMapId++, StudentId: 6, CourseId: 1, Active: 1 });
  state.studentCourseLedger.push({ StudentId: 6, CourseId: 1, TotalFee: 12000, CourseCompleted: 0, CreatedOn: daysAgo(150), Active: 1 });
  state.studentCourseFees.push({ StudentId: 6, CourseId: 1, CourseFees: 3000, Discount: 0, ReceivedDate: daysAgo(140), Active: 1 });

  // Student 7: Invalid phone number student -> Excluded for invalid phone
  state.students.push({
    StudentId: 7,
    RegistrationNumber: "CITN/26/0007",
    StudentFirstName: "Invalid",
    StudentLastName: "Phone",
    ContactNo: "12345",
    FathersName: "Parent Invalid",
    FathersMobileNo: "000",
    Doj: daysAgo(50),
    CreatedOn: daysAgo(50),
    Status: 1,
    Active: 1,
  });
  state.studentCourseMap.push({ StudentCourseMapId: state.nextMapId++, StudentId: 7, CourseId: 1, Active: 1 });
  state.attendance.push({ StudentId: 7, AttendanceDate: daysAgo(2), Active: 1 });
}
seedBaselineStudents();

function buildStudentSnapshotRow(s) {
  const maps = state.studentCourseMap.filter((m) => m.StudentId === s.StudentId && m.Active !== 0);
  const cids = maps.map((m) => m.CourseId);
  const cnames = cids
    .map((id) => state.courses.find((c) => c.CourseId === id)?.CourseName)
    .filter(Boolean);

  const schedules = state.studentCourseLedger.filter((l) => l.StudentId === s.StudentId && l.Active !== 0);
  const activeSchedules = schedules.filter((l) => !l.CourseCompleted);
  const completedSchedules = schedules.filter((l) => Boolean(l.CourseCompleted));
  const totalContractFee = activeSchedules.reduce((sum, l) => sum + Number(l.TotalFee || 0), 0);
  const earliestSched = schedules.length
    ? schedules.map((l) => new Date(l.CreatedOn)).sort((a, b) => a - b)[0]
    : null;
  const primaryCourseId = activeSchedules[0]?.CourseId || cids[0] || null;
  const primaryCourseName = primaryCourseId
    ? state.courses.find((c) => c.CourseId === primaryCourseId)?.CourseName || null
    : null;

  const payments = state.studentCourseFees.filter((f) => f.StudentId === s.StudentId && f.Active !== 0);
  const totalPaidNet = payments.reduce(
    (sum, f) => sum + (Number(f.CourseFees || 0) - Number(f.Discount || 0)),
    0
  );
  const lastPay = payments.length
    ? payments.map((p) => new Date(p.ReceivedDate)).sort((a, b) => b - a)[0]
    : null;

  const atts = state.attendance.filter((a) => a.StudentId === s.StudentId && a.Active !== 0);
  const lastAtt = atts.length
    ? atts.map((a) => new Date(a.AttendanceDate)).sort((a, b) => b - a)[0]
    : null;

  return {
    ...s,
    CourseIdsCsv: cids.join(","),
    CourseNamesCsv: cnames.join(", "),
    ActiveCourseCount: cids.length,
    TimeTableIdsCsv: "",
    BatchLabelsCsv: "09:00 AM - 11:00 AM",
    ScheduleCount: schedules.length,
    ActiveScheduleCount: activeSchedules.length,
    CompletedScheduleCount: completedSchedules.length,
    TotalContractFee: totalContractFee,
    EarliestScheduleDate: earliestSched,
    PrimaryFeeCourseId: primaryCourseId,
    PrimaryFeeCourseName: primaryCourseName,
    TotalPaidNet: totalPaidNet,
    LastPaymentDate: lastPay,
    PaymentCount: payments.length,
    LastAttendanceDate: lastAtt,
    AttendanceCount: atts.length,
    LastExamDate: null,
    ExamCount: 0,
  };
}

function createFakeRequest() {
  const inputs = {};

  return {
    input(name, typeOrVal, maybeVal) {
      inputs[name] = maybeVal !== undefined ? maybeVal : typeOrVal;
      return this;
    },
    async query(rawSql) {
      if (state.sqlOffline) {
        const err = new Error("ETIMEOUT: SQL Server connection refused");
        err.code = "ETIMEOUT";
        throw err;
      }

      const sql = rawSql.replace(/\s+/g, " ").trim();

      // 1. Health & Schema Probes
      if (sql.includes("SELECT 1 AS ok")) return { recordset: [{ ok: 1 }] };
      if (sql.includes("hasQueueTable") && sql.includes("hasCampaignsTable")) {
        return { recordset: [{ alive: 1, hasQueueTable: 1, hasCampaignsTable: 1 }] };
      }
      if (sql.includes("FROM INFORMATION_SCHEMA.TABLES") && sql.includes("foundTables")) {
        return { recordset: [{ foundTables: 3 }] };
      }

      // 2. CommSystemSettings
      if (sql.includes("FROM dbo.CommSystemSettings")) {
        return { recordset: state.settings.map((s) => ({ ...s })) };
      }
      if (sql.includes("MERGE dbo.CommSystemSettings")) {
        const ex = state.settings.find((s) => s.SettingKey === inputs.key);
        if (ex) {
          ex.SettingJson = inputs.json || inputs.val;
        } else {
          state.settings.push({
            SettingKey: inputs.key,
            SettingJson: inputs.json || inputs.val,
          });
        }
        return { recordset: [], rowsAffected: [1] };
      }

      // 3. CommGatewayHealth
      if (sql.includes("SELECT * FROM dbo.CommGatewayHealth WHERE ComponentId = @cid")) {
        const g = state.gatewayHealth.find((x) => x.ComponentId === inputs.cid);
        return { recordset: g ? [{ ...g }] : [] };
      }
      if (sql.includes("FROM dbo.CommGatewayHealth")) {
        if (sql.startsWith("MERGE dbo.CommGatewayHealth") || sql.includes("MERGE dbo.CommGatewayHealth")) {
          // handled below
        } else {
          return { recordset: state.gatewayHealth.map((g) => ({ ...g })) };
        }
      }
      if (sql.includes("MERGE dbo.CommGatewayHealth")) {
        let g = state.gatewayHealth.find((x) => x.ComponentId === inputs.cid);
        if (!g) {
          g = { ComponentId: inputs.cid };
          state.gatewayHealth.push(g);
        }
        if (sql.includes("LastWorkerHeartbeatAt")) {
          g.Status = CONNECTION_STATES.CONNECTED;
          g.CircuitState = "CLOSED";
          g.ConsecutiveFailures = 0;
          g.LastWorkerHeartbeatAt = new Date();
          g.WorkerProcessId = inputs.pid;
          g.LastCheckAt = new Date();
          g.LastSuccessAt = new Date();
        } else {
          g.Status = inputs.status;
          g.CircuitState = inputs.circuit;
          g.ConsecutiveFailures = inputs.failures;
          g.LastLatencyMs = inputs.latency;
          g.ErrorCode = inputs.errCode;
          g.ErrorMessage = inputs.errMsg;
          g.CircuitOpenedAt = inputs.openedAt;
          g.LastCheckAt = new Date();
          if (inputs.ok) g.LastSuccessAt = new Date();
          else g.LastFailureAt = new Date();
        }
        return { recordset: [], rowsAffected: [1] };
      }
      if (sql.includes("UPDATE dbo.CommGatewayHealth SET CircuitState = 'CLOSED'")) {
        const g = state.gatewayHealth.find((x) => x.ComponentId === inputs.cid);
        if (g) {
          g.CircuitState = "CLOSED";
          g.ConsecutiveFailures = 0;
          g.CircuitOpenedAt = null;
        }
        return { recordset: [], rowsAffected: [1] };
      }

      // 4. Audit Logs
      if (sql.includes("INSERT INTO dbo.CommunicationAuditLogs")) {
        state.auditLogs.push({
          Id: state.nextAuditId++,
          ActorUserId: inputs.userId,
          ActorUserName: inputs.userName,
          ActionType: inputs.actionType,
          EntityType: inputs.entityType,
          EntityId: inputs.entityId,
          Summary: inputs.summary,
          CreatedAt: new Date(),
        });
        return { recordset: [], rowsAffected: [1] };
      }
      if (sql.includes("FROM dbo.CommunicationAuditLogs")) {
        return { recordset: [...state.auditLogs].reverse().slice(0, 10) };
      }

      // 5. MessageTemplates
      if (sql.includes("FROM dbo.MessageTemplates WHERE TemplateCode IN")) {
        const codes = [];
        if (sql.includes("'REG_CONFIRM_WA'")) codes.push("REG_CONFIRM_WA", "REG_CONFIRM_SMS");
        if (sql.includes("'FEE_REMINDER_WA'")) codes.push("FEE_REMINDER_WA", "FEE_REMINDER_SMS");
        return {
          recordset: state.templates.filter(
            (t) => codes.includes(t.TemplateCode) && t.IsActive
          ),
        };
      }
      if (sql.includes("SELECT IsSystem FROM dbo.MessageTemplates WHERE Id = @id")) {
        const t = state.templates.find((x) => x.Id === Number(inputs.id));
        return { recordset: t ? [{ IsSystem: t.IsSystem }] : [] };
      }
      if (sql.includes("INSERT INTO dbo.MessageTemplates")) {
        const row = {
          Id: state.nextTemplateId++,
          TemplateCode: null,
          TemplateName: inputs.name,
          TemplateCategory: inputs.cat,
          Channel: inputs.chan,
          MessageContent: inputs.content,
          DltTemplateId: inputs.dltId,
          DltSenderId: inputs.dltSender,
          IsSystem: 0,
          IsActive: inputs.active,
          CreatedAt: new Date(),
          UpdatedAt: new Date(),
        };
        state.templates.push(row);
        return { recordset: [row] };
      }
      if (sql.includes("UPDATE dbo.MessageTemplates SET TemplateName")) {
        const row = state.templates.find((x) => x.Id === Number(inputs.id));
        if (!row) return { recordset: [] };
        if (inputs.name) row.TemplateName = inputs.name;
        if (inputs.cat) row.TemplateCategory = inputs.cat;
        if (inputs.chan) row.Channel = inputs.chan;
        if (inputs.content) row.MessageContent = inputs.content;
        row.UpdatedAt = new Date();
        return { recordset: [row] };
      }
      if (sql.includes("DELETE FROM dbo.MessageTemplates WHERE Id = @id")) {
        state.templates = state.templates.filter((x) => x.Id !== Number(inputs.id));
        return { recordset: [], rowsAffected: [1] };
      }
      if (sql.includes("SELECT * FROM dbo.MessageTemplates")) {
        let list = [...state.templates];
        if (inputs.cat) list = list.filter((t) => t.TemplateCategory === inputs.cat);
        if (inputs.chan) list = list.filter((t) => t.Channel === inputs.chan || t.Channel === "BOTH");
        if (sql.includes("IsActive = 1")) list = list.filter((t) => t.IsActive === 1);
        return { recordset: list };
      }

      // 6. Metadata (Courses, Batches, Branches)
      if (sql.includes("FROM dbo.MasterCourse")) {
        return { recordset: state.courses };
      }
      if (sql.includes("FROM dbo.MasterTimeTable")) {
        return { recordset: state.batches };
      }
      if (sql.includes("SELECT DISTINCT BranchName FROM dbo.StudentRegistration")) {
        return { recordset: [{ BranchName: "Main Campus" }] };
      }

      // 7. Student Registration Transactional Queries
      if (sql.includes("FROM dbo.StudentRegistration WHERE RegistrationNumber =")) {
        const targetReg = inputs.RegistrationNumber || inputs.regNo;
        const dup = state.students.find((s) => s.RegistrationNumber === targetReg);
        return { recordset: dup ? [{ StudentId: dup.StudentId }] : [] };
      }
      if (sql.includes("INSERT INTO dbo.StudentRegistration")) {
        const newId = state.nextStudentId++;
        state.students.push({
          StudentId: newId,
          StudInitialCodeId: inputs.StudInitialCodeId ?? inputs.codeId,
          RegistrationNumber: inputs.RegistrationNumber ?? inputs.regNo,
          StudentFirstName: inputs.StudentFirstName ?? inputs.firstName,
          StudentLastName: inputs.StudentLastName ?? inputs.lastName,
          Gender: inputs.Gender ?? inputs.gender,
          Dob: inputs.Dob ?? inputs.dob,
          Doj: inputs.DateOfJoining ?? inputs.doj,
          FathersName: inputs.FathersName ?? inputs.fatherName,
          FathersMobileNo: inputs.FathersMobileNo ?? inputs.fatherMobile,
          MothersName: inputs.MothersName ?? inputs.motherName,
          MothersMobileNo: inputs.MothersMobileNo ?? inputs.motherMobile,
          Address: inputs.Address ?? inputs.address,
          ContactNo: inputs.ContactNo ?? inputs.contact,
          EmailId: inputs.EmailId ?? inputs.email,
          Status: inputs.Status ?? inputs.status ?? 1,
          Active: 1,
          CreatedOn: inputs.DateOfJoining || new Date(),
        });
        return { recordset: [{ StudentId: newId }] };
      }
      if (sql.includes("INSERT INTO dbo.UserDetail")) {
        if (state.failUserInsertForRollbackTest) {
          throw new Error("SIMULATED_USER_DETAIL_CONSTRAINT_FAILURE");
        }
        state.users.push({
          UserId: state.nextUserId++,
          UserName: inputs.UserName ?? inputs.username,
          Password: inputs.Password ?? inputs.password,
          UserTypeId: 3,
          StudentId: inputs.StudentId ?? inputs.studentId,
          Active: 1,
        });
        return { recordset: [], rowsAffected: [1] };
      }
      if (sql.includes("INSERT INTO dbo.StudentCourseMap")) {
        state.studentCourseMap.push({
          StudentCourseMapId: state.nextMapId++,
          StudentId: inputs.StudentId ?? inputs.studentId,
          CourseId: inputs.CourseId ?? inputs.courseId,
          Active: 1,
        });
        return { recordset: [], rowsAffected: [1] };
      }

      // 8. Student Snapshot & Recipient Search & Pre-dispatch Live Fee Verification
      if (sql.includes("OUTER APPLY ( SELECT STRING_AGG(CAST(scm.CourseId")) {
        let list = [...state.students];
        const filterIds = Object.keys(inputs)
          .filter((k) => k.startsWith("sid"))
          .map((k) => Number(inputs[k]));
        if (filterIds.length > 0 && sql.includes("WHERE s.StudentId IN")) {
          list = list.filter((s) => filterIds.includes(s.StudentId));
        }
        return { recordset: list.map(buildStudentSnapshotRow) };
      }
      if (sql.includes("SELECT TOP (@limit) s.StudentId, s.RegistrationNumber")) {
        let list = state.students.filter((s) => s.Active !== 0);
        if (inputs.q) {
          const needle = String(inputs.q).replace(/%/g, "").toLowerCase();
          list = list.filter((s) =>
            `${s.StudentFirstName} ${s.StudentLastName || ""} ${s.RegistrationNumber} ${s.ContactNo || ""}`
              .toLowerCase()
              .includes(needle)
          );
        }
        return { recordset: list.slice(0, Number(inputs.limit || 50)) };
      }
      if (sql.includes("FROM dbo.StudentRegistration s WHERE s.StudentId = @sid") && sql.includes("PaidAmount")) {
        const s = state.students.find((x) => x.StudentId === Number(inputs.sid));
        if (!s) return { recordset: [] };
        const snap = buildStudentSnapshotRow(s);
        return {
          recordset: [
            {
              Active: s.Active,
              Status: s.Status,
              TotalFee: snap.TotalContractFee,
              PaidAmount: snap.TotalPaidNet,
            },
          ],
        };
      }

      // 9. CommunicationPreferences
      if (sql.includes("SELECT TOP 1 * FROM dbo.CommunicationPreferences WHERE PhoneNumber = @phone AND RecipientType = @rtype")) {
        const row = state.preferences.find(
          (p) => p.PhoneNumber === inputs.phone && p.RecipientType === inputs.rtype
        );
        return { recordset: row ? [{ ...row }] : [] };
      }
      if (sql.includes("SELECT * FROM dbo.CommunicationPreferences WHERE StudentId = @sid")) {
        return {
          recordset: state.preferences.filter((p) => Number(p.StudentId) === Number(inputs.sid)),
        };
      }
      if (sql.includes("FROM dbo.CommunicationPreferences")) {
        if (!sql.includes("MERGE dbo.CommunicationPreferences")) {
          return { recordset: state.preferences.map((p) => ({ ...p })) };
        }
      }
      if (sql.includes("MERGE dbo.CommunicationPreferences")) {
        let row = state.preferences.find(
          (p) => p.PhoneNumber === inputs.phone && p.RecipientType === inputs.rtype
        );
        if (!row) {
          row = {
            Id: state.nextPrefId++,
            PhoneNumber: inputs.phone,
            RecipientType: inputs.rtype,
          };
          state.preferences.push(row);
        }
        Object.assign(row, {
          StudentId: inputs.sid ?? row.StudentId,
          SMSConsent: inputs.sms,
          WhatsAppConsent: inputs.wa,
          PromotionalConsent: inputs.promo,
          TransactionalConsent: inputs.txn,
          FeeReminderConsent: inputs.fee,
          OptOutStatus: inputs.optOut,
          OptOutReason: inputs.reason,
          StudentClassificationOverride: inputs.override,
          UpdatedAt: new Date(),
        });
        return { recordset: [], rowsAffected: [1] };
      }

      // 10. Fee Cooldown Query
      if (sql.includes("MAX(COALESCE(SentAt, CreatedAt)) AS LastRemindedAt")) {
        const byStu = new Map();
        for (const q of state.queue) {
          if (
            q.PurposeCategory === "FEE_REMINDER" &&
            q.StudentId &&
            ["ACCEPTED", "DELIVERED", "PENDING", "PROCESSING"].includes(q.Status)
          ) {
            const dt = new Date(q.SentAt || q.CreatedAt);
            if (!byStu.has(q.StudentId) || dt > byStu.get(q.StudentId)) {
              byStu.set(q.StudentId, dt);
            }
          }
        }
        return {
          recordset: Array.from(byStu.entries()).map(([StudentId, LastRemindedAt]) => ({
            StudentId,
            LastRemindedAt,
          })),
        };
      }

      // 11. Campaigns & CampaignRecipients
      if (sql.includes("SELECT * FROM dbo.Campaigns WHERE IdempotencyKey = @idem")) {
        const found = state.campaigns.find((c) => c.IdempotencyKey === inputs.idem);
        return { recordset: found ? [{ ...found }] : [] };
      }
      if (sql.includes("INSERT INTO dbo.Campaigns")) {
        const id = state.nextCampaignId++;
        const row = {
          Id: id,
          CampaignName: inputs.name,
          CampaignType: inputs.type,
          PurposeCategory: inputs.purpose,
          Description: inputs.desc,
          Status: inputs.status,
          ChannelMode: inputs.chanMode,
          ChannelConfiguration: inputs.chanCfg,
          RecipientConfiguration: inputs.recipCfg,
          RateLimitConfiguration: inputs.rateCfg,
          FallbackConfiguration: inputs.fbCfg,
          WhatsAppTemplateId: inputs.waTpl,
          SmsTemplateId: inputs.smsTpl,
          WhatsAppMessageBody: inputs.waBody,
          SmsMessageBody: inputs.smsBody,
          Timezone: inputs.tz,
          ScheduledAt: inputs.schedAt,
          RequiresApproval: inputs.reqApp,
          ApprovedBy: inputs.appBy,
          ApprovedAt: inputs.appAt,
          InitialEstimatedSeconds: inputs.initEst,
          TotalMatched: inputs.matched,
          TotalEligible: inputs.eligible,
          TotalExcluded: inputs.excluded,
          TotalNeedsReview: inputs.review,
          TotalJobs: inputs.totalJobs,
          PreflightReportJson: inputs.preflight,
          IdempotencyKey: inputs.idem,
          CreatedBy: inputs.createdBy,
          StartedAt: null,
          PausedAt: null,
          AccumulatedPausedSeconds: 0,
          CompletedAt: null,
          CancelledAt: null,
          CreatedAt: new Date(),
          UpdatedAt: new Date(),
        };
        state.campaigns.push(row);
        return { recordset: [{ Id: id }] };
      }
      if (sql.includes("INSERT INTO dbo.CampaignRecipients")) {
        state.campaignRecipients.push({
          Id: state.nextRecipientId++,
          CampaignId: inputs.cid,
          StudentId: inputs.sid,
          RegistrationNumber: inputs.regNo,
          RecipientName: inputs.rName,
          RecipientType: inputs.rType,
          PhoneNumber: inputs.phone,
          StudentClassification: inputs.sClass,
          EligibilityStatus: inputs.eStatus,
          ExclusionReason: inputs.eReason,
          SelectedChannels: inputs.selChans,
          PendingAmount: inputs.pendingAmt,
          DueDate: inputs.dueDate,
          VariablesJson: inputs.vars,
          CreatedAt: new Date(),
        });
        return { recordset: [], rowsAffected: [1] };
      }
      if (sql.includes("SELECT * FROM dbo.CampaignRecipients WHERE CampaignId = @cid AND EligibilityStatus = 'ELIGIBLE'")) {
        return {
          recordset: state.campaignRecipients.filter(
            (r) => r.CampaignId === Number(inputs.cid) && r.EligibilityStatus === "ELIGIBLE"
          ),
        };
      }
      if (sql.includes("SELECT TOP 300 * FROM dbo.CampaignRecipients WHERE CampaignId = @cid")) {
        return {
          recordset: state.campaignRecipients.filter((r) => r.CampaignId === Number(inputs.cid)),
        };
      }
      if (sql.includes("SELECT Status FROM dbo.Campaigns WHERE Id = @cid")) {
        const c = state.campaigns.find((x) => x.Id === Number(inputs.cid));
        return { recordset: c ? [{ Status: c.Status }] : [] };
      }
      if (sql.includes("SELECT * FROM dbo.Campaigns WHERE Id = @id")) {
        const c = state.campaigns.find((x) => x.Id === Number(inputs.id));
        return { recordset: c ? [{ ...c }] : [] };
      }
      if (sql.includes("SELECT COUNT(*) AS totalCampaigns")) {
        return {
          recordset: [
            {
              totalCampaigns: state.campaigns.length,
              activeCampaigns: state.campaigns.filter((c) =>
                ["RUNNING", "QUEUED", "PAUSED", "DEGRADED"].includes(c.Status)
              ).length,
              scheduledCampaigns: state.campaigns.filter((c) => c.Status === "SCHEDULED").length,
              completedCampaigns: state.campaigns.filter((c) =>
                ["COMPLETED", "COMPLETED_WITH_ERRORS"].includes(c.Status)
              ).length,
            },
          ],
        };
      }
      if (sql.includes("SELECT TOP 8 Id, CampaignName")) {
        return { recordset: [...state.campaigns].reverse().slice(0, 8) };
      }
      if (sql.includes("FROM dbo.Campaigns c OUTER APPLY")) {
        const rows = [...state.campaigns].reverse().map((c) => {
          const jobs = state.queue.filter((q) => q.CampaignId === c.Id);
          return {
            ...c,
            SentCount: jobs.filter((q) => ["ACCEPTED", "DELIVERED"].includes(q.Status)).length,
            FailedCount: jobs.filter((q) => ["FAILED", "AMBIGUOUS"].includes(q.Status)).length,
            PendingCount: jobs.filter((q) =>
              ["PENDING", "SCHEDULED", "PROCESSING", "RETRYING"].includes(q.Status)
            ).length,
            TotalCount: state.campaigns.length,
          };
        });
        return { recordset: rows };
      }
      if (sql.includes("FROM dbo.Campaigns c LEFT JOIN dbo.NotificationQueue q ON q.CampaignId = c.Id")) {
        let camps = state.campaigns.filter((c) =>
          ["QUEUED", "RUNNING", "DEGRADED"].includes(c.Status)
        );
        if (inputs.cid) camps = camps.filter((c) => c.Id === Number(inputs.cid));
        return {
          recordset: camps.map((c) => {
            const jobs = state.queue.filter((q) => q.CampaignId === c.Id);
            return {
              Id: c.Id,
              Status: c.Status,
              StartedAt: c.StartedAt,
              totalJobs: jobs.length,
              activeJobs: jobs.filter((q) =>
                ["PENDING", "SCHEDULED", "PROCESSING", "RETRYING"].includes(q.Status)
              ).length,
              succeededJobs: jobs.filter((q) => ["ACCEPTED", "DELIVERED"].includes(q.Status)).length,
              errorJobs: jobs.filter((q) => ["FAILED", "AMBIGUOUS"].includes(q.Status)).length,
            };
          }),
        };
      }
      if (sql.includes("UPDATE dbo.Campaigns SET Status = 'QUEUED', UpdatedAt = SYSUTCDATETIME() OUTPUT INSERTED.Id WHERE Status = 'SCHEDULED'")) {
        const now = new Date();
        const promoted = [];
        for (const c of state.campaigns) {
          if (c.Status === "SCHEDULED" && c.ScheduledAt && new Date(c.ScheduledAt) <= now) {
            c.Status = "QUEUED";
            c.UpdatedAt = now;
            promoted.push({ Id: c.Id });
          }
        }
        return { recordset: promoted };
      }
      if (sql.includes("UPDATE dbo.NotificationQueue SET Status = 'CANCELLED'") && sql.includes("UPDATE dbo.Campaigns SET Status = 'CANCELLED'")) {
        const cid = Number(inputs.id);
        for (const q of state.queue) {
          if (q.CampaignId === cid && ["PENDING", "SCHEDULED", "RETRYING"].includes(q.Status)) {
            q.Status = "CANCELLED";
            q.LastErrorMessage = "Cancelled by administrator";
          }
        }
        const c = state.campaigns.find((x) => x.Id === cid);
        if (c) {
          c.Status = "CANCELLED";
          c.CancelledAt = new Date();
        }
        return { recordset: [] };
      }
      if (sql.includes("UPDATE dbo.NotificationQueue SET Status = 'PENDING'") && sql.includes("UPDATE dbo.Campaigns SET Status = 'RUNNING'")) {
        const cid = Number(inputs.id);
        for (const q of state.queue) {
          if (q.CampaignId === cid && q.Status === "FAILED") {
            q.Status = "PENDING";
            q.RetryCount = 0;
          }
        }
        const c = state.campaigns.find((x) => x.Id === cid);
        if (c) c.Status = "RUNNING";
        return { recordset: [] };
      }
      if (sql.includes("UPDATE dbo.NotificationQueue SET Status = 'PENDING'") && sql.includes("UPDATE dbo.Campaigns SET Status = 'QUEUED'")) {
        const cid = Number(inputs.id);
        for (const q of state.queue) {
          if (q.CampaignId === cid && q.Status === "SCHEDULED") {
            q.Status = "PENDING";
            q.ScheduledAt = null;
          }
        }
        const c = state.campaigns.find((x) => x.Id === cid);
        if (c) {
          c.Status = "QUEUED";
          c.ScheduledAt = null;
        }
        return { recordset: [] };
      }
      if (sql.startsWith("UPDATE dbo.Campaigns")) {
        const cid = Number(inputs.id ?? inputs.cid);
        const c = state.campaigns.find((x) => x.Id === cid);
        if (c) {
          if (sql.includes("SET Status = 'PAUSED'")) {
            c.Status = "PAUSED";
            c.PausedAt = new Date();
          } else if (sql.includes("SET Status = 'RUNNING', PausedAt = NULL")) {
            c.Status = "RUNNING";
            c.PausedAt = null;
            c.AccumulatedPausedSeconds = (c.AccumulatedPausedSeconds || 0) + Number(inputs.extra || 0);
          } else if (sql.includes("SET Status = CASE WHEN Status = 'QUEUED' THEN 'RUNNING'")) {
            if (c.Status === "QUEUED") c.Status = "RUNNING";
            if (!c.StartedAt) c.StartedAt = new Date();
          } else if (sql.includes("TotalJobs = @jobs")) {
            c.Status = inputs.status;
            c.TotalJobs = inputs.jobs;
            c.ApprovedBy = c.ApprovedBy || inputs.appBy;
            c.ApprovedAt = c.ApprovedAt || new Date();
          } else if (inputs.st) {
            c.Status = inputs.st;
            c.StartedAt = c.StartedAt || new Date();
            c.CompletedAt = new Date();
          }
          c.UpdatedAt = new Date();
        }
        return { recordset: [] };
      }

      // 12. NotificationQueue
      if (sql.includes("IF NOT EXISTS (SELECT 1 FROM dbo.NotificationQueue WHERE IdempotencyKey = @idemKey)")) {
        const existing = state.queue.find((q) => q.IdempotencyKey === inputs.idemKey);
        if (existing) {
          return { recordset: [{ Id: existing.Id, Inserted: 0 }] };
        }
        const id = state.nextQueueId++;
        state.queue.push({
          Id: id,
          NotificationEventId: inputs.eventId,
          ParentJobId: inputs.parentId,
          IsFallback: inputs.isFallback,
          FallbackReason: inputs.fallbackReason,
          CampaignId: inputs.campaignId,
          FeeReminderRunId: inputs.feeRunId,
          StudentId: inputs.studentId,
          CourseId: inputs.courseId,
          RegistrationNumber: inputs.regNo,
          RecipientType: inputs.recipType,
          RecipientName: inputs.recipName,
          RecipientPhone: inputs.recipPhone,
          PurposeCategory: inputs.purpose,
          Channel: inputs.channel,
          Provider: inputs.provider,
          MessageTemplateId: inputs.tplId,
          MessageTitle: inputs.title,
          MessageBody: inputs.body,
          FallbackAllowed: inputs.fbAllowed,
          FallbackChannel: inputs.fbChannel,
          FallbackMessageBody: inputs.fbBody,
          ExpectedPendingAmount: inputs.expectedPending,
          Status: inputs.status,
          Priority: inputs.priority,
          RetryCount: 0,
          MaxRetries: inputs.maxRetries,
          NextRetryAt: inputs.nextRetryAt,
          ScheduledAt: inputs.scheduledAt,
          LockedAt: null,
          LockedBy: null,
          LockExpiresAt: null,
          SentAt: null,
          DeliveredAt: null,
          ProviderMessageId: null,
          LastErrorCode: null,
          LastErrorMessage: null,
          IdempotencyKey: inputs.idemKey,
          CreatedBy: inputs.createdBy,
          CreatedAt: new Date(),
          UpdatedAt: new Date(),
        });
        return { recordset: [{ Id: id, Inserted: 1 }] };
      }

      // Recover expired PROCESSING worker locks
      if (sql.includes("WHERE Status = 'PROCESSING' AND LockExpiresAt IS NOT NULL")) {
        const now = new Date();
        const recovered = [];
        for (const q of state.queue) {
          if (q.Status === "PROCESSING" && q.LockExpiresAt && new Date(q.LockExpiresAt) < now) {
            q.RetryCount = (q.RetryCount || 0) + 1;
            q.Status = q.RetryCount > q.MaxRetries ? "FAILED" : "RETRYING";
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            q.LastErrorCode = "WORKER_LOCK_EXPIRED";
            q.LastErrorMessage = "Recovered from expired worker lock after crash/interruption";
            q.UpdatedAt = now;
            recovered.push({ Id: q.Id });
          }
        }
        return { recordset: recovered };
      }

      // Promote standalone or campaign scheduled jobs
      if (sql.includes("UPDATE dbo.NotificationQueue SET Status = 'PENDING'") && sql.includes("AND Status = 'SCHEDULED'")) {
        const now = new Date();
        for (const q of state.queue) {
          if (q.Status === "SCHEDULED") {
            if (!q.CampaignId && q.ScheduledAt && new Date(q.ScheduledAt) <= now) {
              q.Status = "PENDING";
            } else if (q.CampaignId) {
              const c = state.campaigns.find((x) => x.Id === q.CampaignId);
              if (c && c.Status === "QUEUED") q.Status = "PENDING";
            }
          }
        }
        return { recordset: [] };
      }

      // Atomic Job Claiming CTE (`WITH Candidate AS`)
      if (sql.includes("WITH Candidate AS")) {
        const now = new Date();
        const targetChannel = inputs.channel || inputs.chan;
        const maxRows = Number(inputs.limit || inputs.batchLimit || 1);
        const candidates = state.queue
          .filter((q) => {
            if (q.Channel !== targetChannel) return false;
            if (!["PENDING", "RETRYING"].includes(q.Status)) return false;
            if (q.NextRetryAt && new Date(q.NextRetryAt) > now) return false;
            if (q.ScheduledAt && new Date(q.ScheduledAt) > now) return false;
            if (q.CampaignId) {
              const c = state.campaigns.find((x) => x.Id === q.CampaignId);
              if (!c || !["QUEUED", "RUNNING", "DEGRADED"].includes(c.Status)) return false;
            }
            return true;
          })
          .sort((a, b) => b.Priority - a.Priority || a.Id - b.Id)
          .slice(0, maxRows);

        for (const q of candidates) {
          q.Status = "PROCESSING";
          q.LockedAt = now;
          q.LockedBy = inputs.workerId;
          q.LockExpiresAt = new Date(now.getTime() + Number(inputs.lockSec || 120) * 1000);
          q.UpdatedAt = now;
        }
        return { recordset: candidates.map((c) => ({ ...c })) };
      }

      // Offline gateway fallback candidate lookup
      if (sql.includes("SELECT TOP 25 q.* FROM dbo.NotificationQueue q") && sql.includes("q.FallbackAllowed = 1")) {
        const list = state.queue
          .filter((q) => {
            if (q.Channel !== inputs.chan) return false;
            if (!["PENDING", "RETRYING"].includes(q.Status)) return false;
            if (!q.FallbackAllowed || q.IsFallback) return false;
            if (q.CampaignId) {
              const c = state.campaigns.find((x) => x.Id === q.CampaignId);
              if (!c || !["QUEUED", "RUNNING", "DEGRADED"].includes(c.Status)) return false;
            }
            return true;
          })
          .slice(0, 25);
        return { recordset: list.map((x) => ({ ...x })) };
      }

      // Check existing alternative channel job under same NotificationEventId
      if (sql.includes("WHERE NotificationEventId = @eventId AND Channel = @altChan")) {
        const ex = state.queue.find(
          (q) =>
            q.NotificationEventId === inputs.eventId &&
            q.Channel === inputs.altChan &&
            q.Status !== "CANCELLED"
        );
        return { recordset: ex ? [{ Id: ex.Id, Status: ex.Status }] : [] };
      }

      // Overview stats on NotificationQueue
      if (sql.includes("SELECT COUNT(*) AS totalMessages") && sql.includes("FROM dbo.NotificationQueue")) {
        const q = state.queue;
        return {
          recordset: [
            {
              totalMessages: q.length,
              sentAccepted: q.filter((x) => ["ACCEPTED", "DELIVERED"].includes(x.Status)).length,
              deliveredVerified: q.filter((x) => x.Status === "DELIVERED").length,
              pending: q.filter((x) => ["PENDING", "SCHEDULED", "PROCESSING"].includes(x.Status)).length,
              failed: q.filter((x) => x.Status === "FAILED").length,
              retrying: q.filter((x) => x.Status === "RETRYING").length,
              ambiguous: q.filter((x) => x.Status === "AMBIGUOUS").length,
              cancelled: q.filter((x) => x.Status === "CANCELLED").length,
              fallbackTriggered: q.filter((x) => x.Status === "FALLBACK_TRIGGERED").length,
              whatsappSent: q.filter((x) => x.Channel === "WHATSAPP" && ["ACCEPTED", "DELIVERED"].includes(x.Status)).length,
              smsSent: q.filter((x) => x.Channel === "SMS" && ["ACCEPTED", "DELIVERED"].includes(x.Status)).length,
            },
          ],
        };
      }

      // Campaign Live Metrics on NotificationQueue
      if (sql.includes("SELECT COUNT(*) AS totalJobs") && sql.includes("WHERE CampaignId = @id")) {
        const jobs = state.queue.filter((q) => q.CampaignId === Number(inputs.id));
        return {
          recordset: [
            {
              totalJobs: jobs.length,
              acceptedCount: jobs.filter((q) => q.Status === "ACCEPTED").length,
              deliveredCount: jobs.filter((q) => q.Status === "DELIVERED").length,
              failedCount: jobs.filter((q) => q.Status === "FAILED").length,
              ambiguousCount: jobs.filter((q) => q.Status === "AMBIGUOUS").length,
              pendingCount: jobs.filter((q) => ["PENDING", "SCHEDULED", "PROCESSING"].includes(q.Status)).length,
              retryingCount: jobs.filter((q) => q.Status === "RETRYING").length,
              cancelledCount: jobs.filter((q) => q.Status === "CANCELLED").length,
              fallbackTriggeredCount: jobs.filter((q) => q.Status === "FALLBACK_TRIGGERED").length,
              reconciledSkippedCount: jobs.filter((q) => q.Status === "SKIPPED_RECONCILED").length,
              whatsappTotal: jobs.filter((q) => q.Channel === "WHATSAPP").length,
              whatsappSent: jobs.filter((q) => q.Channel === "WHATSAPP" && ["ACCEPTED", "DELIVERED"].includes(q.Status)).length,
              whatsappPending: jobs.filter((q) => q.Channel === "WHATSAPP" && ["PENDING", "SCHEDULED", "PROCESSING", "RETRYING"].includes(q.Status)).length,
              smsTotal: jobs.filter((q) => q.Channel === "SMS").length,
              smsSent: jobs.filter((q) => q.Channel === "SMS" && ["ACCEPTED", "DELIVERED"].includes(q.Status)).length,
              smsPending: jobs.filter((q) => q.Channel === "SMS" && ["PENDING", "SCHEDULED", "PROCESSING", "RETRYING"].includes(q.Status)).length,
            },
          ],
        };
      }

      // Campaign jobs list & CSV export query
      if (sql.includes("FROM dbo.NotificationQueue WHERE CampaignId = @cid ORDER BY Id ASC")) {
        return {
          recordset: state.queue.filter((q) => q.CampaignId === Number(inputs.cid)),
        };
      }

      // Student Communication History
      if (sql.includes("FROM dbo.NotificationQueue q LEFT JOIN dbo.Campaigns c ON c.Id = q.CampaignId WHERE q.StudentId = @sid")) {
        const list = state.queue
          .filter((q) => Number(q.StudentId) === Number(inputs.sid))
          .map((q) => ({
            ...q,
            CampaignName:
              state.campaigns.find((c) => c.Id === q.CampaignId)?.CampaignName || q.MessageTitle,
          }));
        return { recordset: list };
      }

      // Queue Inspector list
      if (sql.includes("FROM dbo.NotificationQueue q LEFT JOIN dbo.Campaigns c ON c.Id = q.CampaignId") && sql.includes("OFFSET")) {
        let list = [...state.queue].reverse();
        if (inputs.status) list = list.filter((q) => q.Status === inputs.status);
        if (inputs.chan) list = list.filter((q) => q.Channel === inputs.chan);
        return {
          recordset: list.map((q) => ({ ...q, TotalCount: list.length })),
        };
      }

      // Single NotificationQueue row updates
      if (sql.startsWith("UPDATE dbo.NotificationQueue")) {
        const id = Number(inputs.id);
        const q = state.queue.find((x) => x.Id === id);
        if (q) {
          if (sql.includes("WHERE Id = @id AND Status = 'AMBIGUOUS'")) {
            if (q.Status === "AMBIGUOUS") {
              q.Status = inputs.status;
              q.ProviderMessageId = inputs.pmid || q.ProviderMessageId;
              if (inputs.status === "DELIVERED") {
                q.SentAt = q.SentAt || new Date();
                q.DeliveredAt = new Date();
              }
              q.LastErrorMessage = inputs.note;
            }
          } else if (sql.includes("SET Status = 'FALLBACK_TRIGGERED'")) {
            q.Status = "FALLBACK_TRIGGERED";
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            q.LastErrorMessage = inputs.reason;
          } else if (sql.includes("SET Status = 'SKIPPED_RECONCILED'")) {
            q.Status = "SKIPPED_RECONCILED";
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            q.LastErrorCode = "FEE_RECONCILED";
            q.LastErrorMessage = inputs.msg;
          } else if (sql.includes("LastErrorCode = 'CONSENT_REVOKED'")) {
            q.Status = "CANCELLED";
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            q.LastErrorCode = "CONSENT_REVOKED";
            q.LastErrorMessage = inputs.msg;
          } else if (sql.includes("SET Status = 'CANCELLED'")) {
            q.Status = "CANCELLED";
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
          } else if (sql.includes("SET Status = @status, ProviderMessageId = @pmid")) {
            q.Status = inputs.status;
            q.ProviderMessageId = inputs.pmid;
            q.SentAt = new Date();
            if (inputs.status === "DELIVERED") q.DeliveredAt = new Date();
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            q.LastErrorCode = null;
            q.LastErrorMessage = null;
          } else if (sql.includes("SET Status = 'AMBIGUOUS'")) {
            q.Status = "AMBIGUOUS";
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            q.LastErrorCode = inputs.errCode;
            q.LastErrorMessage = inputs.errMsg;
          } else if (sql.includes("SET Status = 'RETRYING'")) {
            q.Status = "RETRYING";
            q.RetryCount = inputs.rc;
            q.NextRetryAt = inputs.nextAt;
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            q.LastErrorCode = inputs.errCode;
            q.LastErrorMessage = inputs.errMsg;
          } else if (sql.includes("SET Status = 'FAILED'")) {
            q.Status = "FAILED";
            q.RetryCount = inputs.rc;
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            q.LastErrorCode = inputs.errCode;
            q.LastErrorMessage = inputs.errMsg;
          } else if (sql.includes("SET Status = 'PENDING'")) {
            q.Status = "PENDING";
            q.LockedAt = null;
            q.LockedBy = null;
            q.LockExpiresAt = null;
            if (inputs.errCode) q.LastErrorCode = inputs.errCode;
            if (inputs.errMsg) q.LastErrorMessage = inputs.errMsg;
          }
          q.UpdatedAt = new Date();
        }
        return { recordset: [] };
      }

      // 13. NotificationLogs
      if (sql.includes("INSERT INTO dbo.NotificationLogs")) {
        state.logs.push({
          Id: state.nextLogId++,
          NotificationId: inputs.nid,
          CampaignId: inputs.cid,
          Provider: inputs.prov,
          Channel: inputs.chan,
          AttemptNumber: inputs.attempt,
          LatencyMs: inputs.lat,
          HttpStatus: inputs.http,
          Outcome: inputs.outcome,
          ProviderMessageId: inputs.pmid,
          Success: inputs.succ,
          ErrorCode: inputs.errCode,
          ErrorMessage: inputs.errMsg,
          CreatedAt: new Date(),
        });
        return { recordset: [] };
      }
      if (sql.includes("AVG(CAST(LatencyMs AS FLOAT)) AS avgLatencyMs FROM dbo.NotificationLogs")) {
        return { recordset: [] };
      }
      if (sql.includes("SELECT * FROM dbo.NotificationLogs WHERE NotificationId = @nid")) {
        return {
          recordset: state.logs.filter((l) => l.NotificationId === Number(inputs.nid)),
        };
      }

      // 14. FeeReminderRuns
      if (sql.includes("INSERT INTO dbo.FeeReminderRuns")) {
        const id = state.nextRunId++;
        state.feeRuns.push({
          Id: id,
          BillingPeriod: inputs.period,
          RunStatus: inputs.status,
          TotalEvaluated: inputs.eval,
          TotalEligible: inputs.elig,
          TotalExcluded: inputs.excl,
          TotalNeedsReview: inputs.rev,
          TotalPendingAmount: inputs.amt,
          CampaignId: null,
          CreatedAt: new Date(),
        });
        return { recordset: [{ Id: id }] };
      }
      if (sql.includes("UPDATE dbo.FeeReminderRuns SET CampaignId = @cid WHERE Id = @rid")) {
        const r = state.feeRuns.find((x) => x.Id === Number(inputs.rid));
        if (r) r.CampaignId = inputs.cid;
        return { recordset: [] };
      }
      if (sql.includes("FROM dbo.FeeReminderRuns fr")) {
        return {
          recordset: state.feeRuns.map((r) => ({
            ...r,
            CampaignStatus: state.campaigns.find((c) => c.Id === r.CampaignId)?.Status || null,
          })),
        };
      }

      throw new Error("UNHANDLED_MOCK_SQL: " + sql.slice(0, 160));
    },
  };
}

// Patch mssql.Transaction & mssql.Request so atomic rollback is genuinely tested!
const OrigTransaction = mssql.Transaction;
const OrigRequest = mssql.Request;

class FakeTransaction {
  constructor() {
    this._snapshot = null;
  }
  async begin() {
    if (state.sqlOffline) {
      const err = new Error("SQL Offline");
      err.code = "ECONNREFUSED";
      throw err;
    }
    this._snapshot = JSON.parse(JSON.stringify(state));
  }
  async commit() {
    this._snapshot = null;
  }
  async rollback() {
    if (this._snapshot) {
      Object.keys(this._snapshot).forEach((k) => {
        state[k] = this._snapshot[k];
      });
      this._snapshot = null;
    }
  }
}

mssql.Transaction = FakeTransaction;
mssql.Request = function FakeMssqlRequest() {
  return createFakeRequest();
};

// Inject fake connectDB BEFORE requiring backend modules
const dbModulePath = require.resolve("../src/config/db.js");
require.cache[dbModulePath] = {
  id: dbModulePath,
  filename: dbModulePath,
  loaded: true,
  exports: {
    connectDB: async () => {
      if (state.sqlOffline) {
        const err = new Error("SQL Server pool offline");
        err.code = "ECONNREFUSED";
        throw err;
      }
      return { request: () => createFakeRequest(), on: () => {} };
    },
    config: {},
  },
};

// ============================================================================
// 2. LOAD REAL PRODUCTION MODULES, CONTROLLERS & WORKER
// ============================================================================
const providers = require("../src/services/communication/providers");
const { invalidateSettingsCache } = require("../src/services/communication/settingsService");
const {
  checkAllConnections,
  recordComponentOutcome,
  setSimulatedSqlOutage,
} = require("../src/services/communication/connectionHealthManager");

async function resetCircuitBreaker(cid) {
  await recordComponentOutcome(cid, {
    status: CONNECTION_STATES.CONNECTED,
    success: true,
    latencyMs: 1,
  });
}
const {
  normalizePhoneNumber,
  calculateSmsSegments,
  renderMessageTemplate,
} = require("../src/services/communication/phoneAndSmsUtils");
const { NotificationWorker } = require("../src/worker/notificationWorker");
const adminController = require("../src/controllers/adminController");
const communicationController = require("../src/controllers/communicationController");

// Configure mock OpenWA & TextBee gateways (zero real network calls)
let waCalls = [];
let smsCalls = [];
let waBehavior = "OK"; // OK | OFFLINE | RATE_LIMITED | TIMEOUT_AMBIGUOUS
let smsBehavior = "OK";

function syncMockGateways() {
  providers.setMockProvider(PROVIDERS.OPENWA, {
    checkHealth: async () =>
      waBehavior === "OFFLINE"
        ? {
            status: CONNECTION_STATES.DISCONNECTED,
            latencyMs: 5,
            errorCode: "SESSION_DISCONNECTED",
            errorMessage: "OpenWA disconnected",
          }
        : {
            status: CONNECTION_STATES.CONNECTED,
            latencyMs: 8,
            errorCode: null,
            errorMessage: null,
          },
    sendMessage: async ({ phone, message, idempotencyKey }) => {
      waCalls.push({ phone, message, idempotencyKey });
      if (waBehavior === "OFFLINE") {
        return {
          success: false,
          outcome: "FAILED",
          providerStateImpact: CONNECTION_STATES.DISCONNECTED,
          errorCode: "GATEWAY_UNREACHABLE",
          errorMessage: "OpenWA offline",
          retryable: true,
          latencyMs: 5,
        };
      }
      if (waBehavior === "RATE_LIMITED") {
        return {
          success: false,
          outcome: "RATE_LIMITED",
          httpStatus: 429,
          errorCode: "RATE_LIMITED",
          errorMessage: "429 Too Many Requests",
          retryable: true,
          latencyMs: 10,
        };
      }
      if (waBehavior === "TIMEOUT_AMBIGUOUS") {
        return {
          success: false,
          outcome: "AMBIGUOUS",
          errorCode: "POST_SEND_TIMEOUT_AMBIGUOUS",
          errorMessage: "Socket timed out after POST",
          retryable: false,
          latencyMs: 15000,
        };
      }
      return {
        success: true,
        outcome: "ACCEPTED",
        providerMessageId: `wa_${waCalls.length}`,
        httpStatus: 200,
        latencyMs: 12,
      };
    },
  });

  providers.setMockProvider(PROVIDERS.TEXTBEE, {
    checkHealth: async () =>
      smsBehavior === "OFFLINE"
        ? {
            status: CONNECTION_STATES.DISCONNECTED,
            latencyMs: 5,
            errorCode: "DEVICE_OFFLINE",
            errorMessage: "TextBee Android offline",
          }
        : {
            status: CONNECTION_STATES.CONNECTED,
            latencyMs: 10,
            errorCode: null,
            errorMessage: null,
          },
    sendMessage: async ({ phone, message, idempotencyKey }) => {
      smsCalls.push({ phone, message, idempotencyKey });
      if (smsBehavior === "OFFLINE") {
        return {
          success: false,
          outcome: "FAILED",
          providerStateImpact: CONNECTION_STATES.DISCONNECTED,
          errorCode: "GATEWAY_UNREACHABLE",
          errorMessage: "TextBee unreachable",
          retryable: true,
          latencyMs: 5,
        };
      }
      return {
        success: true,
        outcome: "ACCEPTED",
        providerMessageId: `sms_${smsCalls.length}`,
        httpStatus: 200,
        latencyMs: 15,
      };
    },
  });
}
syncMockGateways();

function setSqlDown(down) {
  state.sqlOffline = down;
  setSimulatedSqlOutage(down);
}

// Express test app mounting the real controllers & RBAC logic
const app = express();
app.use(express.json());

let currentActor = { UserId: 1, UserName: "admin", UserTypeId: 1, role: "admin" };
app.use((req, _res, next) => {
  req.user = currentActor;
  next();
});
const requireAdmin = (req, res, next) => {
  if (req.user?.UserTypeId !== 1) return res.status(403).json({ message: "Access denied" });
  next();
};

app.post("/api/students/add", requireAdmin, adminController.addStudent);
app.get("/api/students/:studentId/communications", communicationController.getStudentCommunicationHistory);
app.get("/api/admin/communication/overview", requireAdmin, communicationController.getOverviewDashboard);
app.post("/api/admin/communication/health/check", requireAdmin, communicationController.runHealthCheck);
app.post("/api/admin/communication/recipients/preview", requireAdmin, communicationController.previewRecipientsAndEstimate);
app.post("/api/admin/communication/preflight", requireAdmin, communicationController.preflightCampaign);
app.post("/api/admin/communication/individual/send", requireAdmin, communicationController.sendIndividualMessage);
app.post("/api/admin/communication/campaigns", requireAdmin, communicationController.createCampaign);
app.get("/api/admin/communication/campaigns/:id", requireAdmin, communicationController.getCampaignById);
app.post("/api/admin/communication/campaigns/:id/control", requireAdmin, communicationController.controlCampaignAction);
app.get("/api/admin/communication/campaigns/:id/export", requireAdmin, communicationController.exportCampaignReportCsv);
app.post("/api/admin/communication/fee-reminders/analyze", requireAdmin, communicationController.analyzeFeeEligibility);
app.post("/api/admin/communication/fee-reminders/runs", requireAdmin, communicationController.createFeeReminderRun);
app.post("/api/admin/communication/queue/:id/reconcile", requireAdmin, communicationController.reconcileAmbiguousJobEndpoint);
app.post("/api/admin/communication/preferences", requireAdmin, communicationController.upsertCommunicationPreference);

// ============================================================================
// 3. EXECUTE ALL 32 SCENARIOS
// ============================================================================
const server = app.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const reqJson = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const ct = res.headers.get("content-type") || "";
    const data = ct.includes("json") ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
  };

  const worker = new NotificationWorker({
    workerId: "test-worker-1",
    enforcePacing: false,
    enforceOperationalWindow: false,
  });

  let passed = 0;
  let failed = 0;

  const assertScenario = (num, title, cond, debugInfo) => {
    if (cond) {
      passed++;
      console.log(`  ✅ [Scenario ${String(num).padStart(2, "0")}] ${title}`);
    } else {
      failed++;
      console.error(
        `  ❌ [Scenario ${String(num).padStart(2, "0")}] ${title}`,
        debugInfo !== undefined ? JSON.stringify(debugInfo).slice(0, 400) : ""
      );
    }
  };

  try {
    console.log("\n=== CITN COMMUNICATION PLATFORM — 32-SCENARIO AUTOMATED SUITE ===\n");
    await checkAllConnections();

    // Scenario 1: Phone normalization & GSM-7 / UCS-2 SMS segment calculator
    const pValid = normalizePhoneNumber("98765 43210");
    const pBad = normalizePhoneNumber("12345");
    const segGsm = calculateSmsSegments("Hello CITN Student, your registration CITN/26/0001 is active.");
    const segUni = calculateSmsSegments("✨ नमस्ते CITN Student! Warm Diwali Wishes ✨".repeat(3));
    assertScenario(
      1,
      "Phone normalization (+91 E.164) & GSM-7 / UCS-2 multi-segment SMS estimation",
      pValid.valid &&
        pValid.normalized === "+919876543210" &&
        !pBad.valid &&
        segGsm.encoding === "GSM-7" &&
        segUni.encoding === "UNICODE" &&
        segUni.segments >= 2,
      { pValid, pBad, segGsm, segUni }
    );

    // Scenario 2: Template placeholder validation flags missing variables
    const tplCheck = renderMessageTemplate("Hello {{studentName}}, secret {{missingCustomVar}}", {
      studentName: "Aarav",
    });
    assertScenario(
      2,
      "Template placeholder validator detects unpopulated/missing variables before dispatch",
      !tplCheck.isValid && tplCheck.missingPlaceholders.includes("missingCustomVar"),
      tplCheck
    );

    // Scenario 3: New student registration creates student + CITN/YY/NNNN + 4 notification jobs atomically
    const regRes = await reqJson("POST", "/api/students/add", {
      StudInitialCodeId: 1,
      RegistrationNumber: "CITN/26/0101",
      StudentFirstName: "Ananya",
      StudentLastName: "Sharma",
      Gender: "Female",
      Dob: "2005-08-15",
      Doj: "2026-11-22",
      FathersName: "Vinod Sharma",
      FathersMobileNo: "9811122233",
      MothersName: "Meena Sharma",
      Address: "Asola Fatehpur Beri, New Delhi",
      ContactNo: "9811122244",
      courseIds: [1],
    });
    const regJobs = state.queue.filter((q) => q.StudentId === regRes.data?.studentId);
    assertScenario(
      3,
      "Student registration preserves CITN/YY/NNNN & atomically enqueues 4 jobs (Student WA/SMS + Parent WA/SMS)",
      regRes.status === 200 &&
        regRes.data.username === "CITN/26/0101" &&
        regRes.data.initialPassword === "15082005" &&
        regRes.data.notificationsQueued === 4 &&
        regJobs.length === 4,
      { status: regRes.status, data: regRes.data, jobCount: regJobs.length }
    );

    // Scenario 4: Registration transaction rollback leaves ZERO orphan student or notification jobs
    const beforeStudents = state.students.length;
    const beforeQueue = state.queue.length;
    state.failUserInsertForRollbackTest = true;
    const failReg = await reqJson("POST", "/api/students/add", {
      StudInitialCodeId: 1,
      RegistrationNumber: "CITN/26/0102",
      StudentFirstName: "Rollback",
      FathersName: "Parent",
      FathersMobileNo: "9811199991",
      ContactNo: "9811199992",
      Dob: "2004-01-01",
      Address: "Delhi",
    });
    state.failUserInsertForRollbackTest = false;
    assertScenario(
      4,
      "Mid-registration failure rolls back SQL transaction cleanly (zero orphan student or queue jobs)",
      failReg.status === 500 &&
        state.students.length === beforeStudents &&
        state.queue.length === beforeQueue
    );

    // Scenario 5: SQL Server outage during registration returns HTTP 503 safely
    setSqlDown(true);
    const sqlDownReg = await reqJson("POST", "/api/students/add", {
      RegistrationNumber: "CITN/26/0103",
      StudentFirstName: "Offline",
      Dob: "2004-01-01",
    });
    setSqlDown(false);
    await checkAllConnections();
    assertScenario(
      5,
      "SQL Server outage blocks registration with clear HTTP 503 Service Unavailable",
      sqlDownReg.status === 503,
      sqlDownReg
    );

    // Scenario 6: Registration when both gateways are offline still saves student & queues PENDING jobs
    waBehavior = "OFFLINE";
    smsBehavior = "OFFLINE";
    const offlineGwReg = await reqJson("POST", "/api/students/add", {
      StudInitialCodeId: 1,
      RegistrationNumber: "CITN/26/0104",
      StudentFirstName: "Queued",
      StudentLastName: "Safely",
      Gender: "Male",
      Dob: "2003-04-10",
      FathersName: "Mohan",
      FathersMobileNo: "9811144455",
      MothersName: "Radha",
      Address: "Delhi",
      ContactNo: "9811144466",
    });
    waBehavior = "OK";
    smsBehavior = "OK";
    await checkAllConnections();
    assertScenario(
      6,
      "Gateway offline does NOT block student registration — jobs persist in PENDING queue",
      offlineGwReg.status === 200 && offlineGwReg.data?.notificationsQueued === 4,
      offlineGwReg.data
    );

    // Scenario 7: Worker processes queued registration notifications via mocked OpenWA & TextBee
    for (let i = 0; i < 8; i++) await worker.processTick();
    const sentRegJobs = state.queue.filter(
      (q) => q.StudentId === regRes.data.studentId && q.Status === JOB_STATUSES.ACCEPTED
    );
    assertScenario(
      7,
      "Standalone NotificationWorker claims & delivers WhatsApp + SMS registration jobs",
      sentRegJobs.length === 4 && waCalls.length >= 4 && smsCalls.length >= 4,
      { sentRegJobs: sentRegJobs.length, waCalls: waCalls.length, smsCalls: smsCalls.length }
    );

    // Scenario 8: Individual message to existing student
    const indStudentRes = await reqJson("POST", "/api/admin/communication/individual/send", {
      title: "Class Schedule Notice",
      studentIds: [1],
      recipientMode: "STUDENT",
      channelMode: "BOTH",
      purposeCategory: "ACADEMIC",
      whatsappMessageBody: "Hi {{studentName}}, class at 10 AM.",
      smsMessageBody: "CITN: Hi {{studentName}}, class at 10 AM.",
    });
    assertScenario(
      8,
      "Individual message to existing student queues personalized WA + SMS jobs",
      indStudentRes.status === 200 && indStudentRes.data.queuedJobs === 2,
      indStudentRes.data
    );

    // Scenario 9: Individual message to custom phone number
    const indCustomRes = await reqJson("POST", "/api/admin/communication/individual/send", {
      title: "Counseling Inquiry",
      manualNumbers: ["9899001122"],
      channelMode: "WHATSAPP",
      purposeCategory: "ACADEMIC",
      whatsappMessageBody: "Welcome to CITN Counseling!",
    });
    assertScenario(
      9,
      "Individual message to custom 10-digit Indian mobile normalizes & queues cleanly",
      indCustomRes.status === 200 && indCustomRes.data.queuedJobs === 1,
      indCustomRes.data
    );

    // Scenario 10: Deduplication when Student & Parent share the exact same mobile number (Student #5)
    const dedupPreview = await reqJson("POST", "/api/admin/communication/recipients/preview", {
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [5],
        recipientMode: "BOTH",
      },
      channelMode: "WHATSAPP",
      whatsappMessageBody: "Notice for {{studentName}}",
    });
    assertScenario(
      10,
      "Duplicate phone numbers across Student & Parent in same campaign are deduplicated",
      dedupPreview.status === 200 && dedupPreview.data.summary.whatsappEligibleJobs === 1,
      dedupPreview.data?.summary
    );

    // Scenario 11: Invalid contact number (#7) is automatically excluded with explicit reason
    const invalidPreview = await reqJson("POST", "/api/admin/communication/recipients/preview", {
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [7],
        recipientMode: "BOTH",
      },
      channelMode: "BOTH",
      whatsappMessageBody: "Test",
      smsMessageBody: "Test",
    });
    assertScenario(
      11,
      "Invalid phone numbers are excluded during audience evaluation with audit reason",
      invalidPreview.data.summary.eligibleRecipients === 0 &&
        invalidPreview.data.summary.excludedRecipients >= 1,
      invalidPreview.data?.summary
    );

    // Scenario 12: Fee Reminder Audit — Verified Active Fee-Pending Student (#1) is ELIGIBLE
    const feeAudit = await reqJson("POST", "/api/admin/communication/fee-reminders/analyze", {});
    const s1Eligible = feeAudit.data.eligible.some((e) => e.studentId === 1);
    assertScenario(
      12,
      "Fee Reminder Engine marks active student with verified unpaid ledger (#1) as ELIGIBLE",
      feeAudit.status === 200 && s1Eligible,
      { totalEligible: feeAudit.data.totalEligible }
    );

    // Scenario 13: Newly admitted student (#2, 3 days old) is protected by admission grace period
    const s2Excluded = feeAudit.data.excluded.find((e) => e.studentId === 2);
    assertScenario(
      13,
      "Newly admitted student within grace period (#2) is classified NEW_ENROLLMENT & EXCLUDED",
      Boolean(s2Excluded && s2Excluded.classification === "NEW_ENROLLMENT"),
      s2Excluded
    );

    // Scenario 14: Student with missing fee ledger (#3) is routed to NEEDS_REVIEW (never assumed unpaid!)
    const s3Review = feeAudit.data.needsReview.find((e) => e.studentId === 3);
    assertScenario(
      14,
      "Student with missing StudentCourse fee ledger (#3) is routed to NEEDS_REVIEW, never sent reminder",
      Boolean(s3Review && s3Review.reason.toLowerCase().includes("missing active fee schedule")),
      s3Review
    );

    // Scenario 15: Dropped/inactive student (#4) and fully paid student (#5) are EXCLUDED
    const s4Ex = feeAudit.data.excluded.some((e) => e.studentId === 4);
    const s5Ex = feeAudit.data.excluded.some((e) => e.studentId === 5);
    assertScenario(
      15,
      "Withdrawn/inactive (#4) and fully paid (#5) students are EXCLUDED from fee reminders",
      s4Ex && s5Ex
    );

    // Scenario 16: Long-inactive unverified student (#6) is routed to NEEDS_REVIEW
    const s6Rev = feeAudit.data.needsReview.find((e) => e.studentId === 6);
    assertScenario(
      16,
      "Long-inactive student with old balance (#6) is flagged ACTIVITY_REVIEW_REQUIRED -> NEEDS_REVIEW",
      Boolean(s6Rev && s6Rev.classification === "ACTIVITY_REVIEW_REQUIRED"),
      s6Rev
    );

    // Scenario 17: Monthly Fee Reminder Run defaults to PENDING_APPROVAL until admin approves
    const stagedRun = await reqJson("POST", "/api/admin/communication/fee-reminders/runs", {
      recipientMode: "BOTH",
      channelMode: "BOTH",
      approveAndExecuteNow: false,
    });
    assertScenario(
      17,
      "Fee Reminder Run stages in PENDING_APPROVAL (campaign READY, 0 jobs dispatched) until admin approves",
      stagedRun.status === 200 &&
        stagedRun.data.status === "PENDING_APPROVAL" &&
        stagedRun.data.campaign?.Status === CAMPAIGN_STATES.READY &&
        stagedRun.data.queuedJobs === 0,
      stagedRun.data
    );

    // Scenario 18: Approving Fee Reminder Campaign materializes & queues Student + Parent fee reminders
    const feeCampaignId = stagedRun.data.campaign.Id;
    const approvedCamp = await reqJson(
      "POST",
      `/api/admin/communication/campaigns/${feeCampaignId}/control`,
      { action: "APPROVE" }
    );
    assertScenario(
      18,
      "Admin approval of Fee Reminder Campaign atomically materializes & queues jobs",
      approvedCamp.status === 200 && approvedCamp.data.metrics.totalJobs >= 2,
      approvedCamp.data?.metrics
    );

    // Scenario 19: Pre-dispatch live payment reconciliation!
    // Simulate Student #1 paying their remaining ₹5,000 BEFORE worker picks up their queued fee reminder!
    state.studentCourseFees.push({
      StudentId: 1,
      CourseId: 1,
      CourseFees: 5000,
      Discount: 0,
      ReceivedDate: new Date(),
      Active: 1,
    });
    for (let i = 0; i < 6; i++) await worker.processTick();
    const feeCampJobs = state.queue.filter((q) => q.CampaignId === feeCampaignId);
    const allSkippedReconciled =
      feeCampJobs.length > 0 &&
      feeCampJobs.every((q) => q.Status === JOB_STATUSES.SKIPPED_RECONCILED);
    assertScenario(
      19,
      "Pre-dispatch payment reconciliation skips queued fee reminder when student pays before send",
      allSkippedReconciled,
      feeCampJobs.map((j) => ({ id: j.Id, status: j.Status, reason: j.LastErrorMessage }))
    );

    // Restore ₹5,000 balance on Student #1 and record an ACCEPTED fee reminder job to verify cooldown
    state.studentCourseFees.pop();
    state.queue.push({
      Id: state.nextQueueId++,
      NotificationEventId: "evt_cooldown_test",
      CampaignId: feeCampaignId,
      StudentId: 1,
      RecipientType: "STUDENT",
      RecipientName: "Aarav Verma",
      RecipientPhone: "+919810011111",
      PurposeCategory: "FEE_REMINDER",
      Channel: "WHATSAPP",
      Provider: "OPENWA",
      Status: "ACCEPTED",
      SentAt: new Date(),
      CreatedAt: new Date(),
    });
    const cooldownAudit = await reqJson("POST", "/api/admin/communication/fee-reminders/analyze", {});
    const s1CooldownEx = cooldownAudit.data.excluded.find((e) => e.studentId === 1);
    assertScenario(
      20,
      "Fee Reminder Cooldown blocks re-reminding a student who was reminded within cooldown window",
      Boolean(s1CooldownEx && s1CooldownEx.reason.toLowerCase().includes("cooldown")),
      s1CooldownEx
    );

    // Scenario 21: Opt-Out / DND enforcement blocks bulk/festival messages & fallbacks
    await reqJson("POST", "/api/admin/communication/preferences", {
      studentId: 1,
      recipientType: "STUDENT",
      phoneNumber: "9810011111",
      whatsAppConsent: false,
      smsConsent: false,
      promotionalConsent: false,
      optOutStatus: true,
      optOutReason: "Student requested DND",
    });
    const optOutPreview = await reqJson("POST", "/api/admin/communication/recipients/preview", {
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [1],
        recipientMode: "STUDENT",
        purposeCategory: "FESTIVAL",
      },
      channelMode: "BOTH",
      whatsappMessageBody: "Happy Diwali!",
      smsMessageBody: "Happy Diwali!",
    });
    assertScenario(
      21,
      "Global Opt-Out / Channel DND strictly blocks campaign targeting",
      optOutPreview.data.summary.eligibleRecipients === 0 &&
        optOutPreview.data.summary.excludedRecipients >= 1,
      optOutPreview.data?.summary
    );
    // Re-enable Student #1 WA+SMS for remaining tests
    await reqJson("POST", "/api/admin/communication/preferences", {
      studentId: 1,
      recipientType: "STUDENT",
      phoneNumber: "9810011111",
      whatsAppConsent: true,
      smsConsent: true,
      promotionalConsent: true,
      transactionalConsent: true,
      feeReminderConsent: true,
      optOutStatus: false,
    });

    // Scenario 22: Festival Scheduled Campaign stays SCHEDULED until due
    const futureIso = new Date(Date.now() + 3600000).toISOString();
    const schedCamp = await reqJson("POST", "/api/admin/communication/campaigns", {
      campaignName: "Scheduled Diwali Wishes",
      campaignType: "FESTIVAL",
      purposeCategory: "FESTIVAL",
      channelMode: "WHATSAPP",
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [1, 5],
        recipientMode: "STUDENT",
        purposeCategory: "FESTIVAL",
      },
      whatsappMessageBody: "✨ Warm Diwali wishes, {{studentName}}!",
      scheduledAt: futureIso,
    });
    assertScenario(
      22,
      "Future-scheduled Festival Campaign enters SCHEDULED state without premature sending",
      schedCamp.status === 200 &&
        schedCamp.data.campaign?.Status === CAMPAIGN_STATES.SCHEDULED,
      schedCamp.data?.campaign
    );

    // Scenario 23: Campaign Pause, Resume & Cancel Remaining controls
    const ctrlCamp = await reqJson("POST", "/api/admin/communication/campaigns", {
      campaignName: "Controllable Bulk Notice",
      campaignType: "BULK",
      purposeCategory: "ACADEMIC",
      channelMode: "BOTH",
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [1, 5],
        recipientMode: "STUDENT",
        purposeCategory: "ACADEMIC",
      },
      whatsappMessageBody: "Bulk WA for {{studentName}}",
      smsMessageBody: "Bulk SMS for {{studentName}}",
    });
    const cid = ctrlCamp.data.campaign.Id;
    const pauseRes = await reqJson("POST", `/api/admin/communication/campaigns/${cid}/control`, {
      action: "PAUSE",
    });
    const resumeRes = await reqJson("POST", `/api/admin/communication/campaigns/${cid}/control`, {
      action: "RESUME",
    });
    const cancelRes = await reqJson("POST", `/api/admin/communication/campaigns/${cid}/control`, {
      action: "CANCEL",
    });
    assertScenario(
      23,
      "Live Campaign Pause, Resume, and Cancel Remaining transition campaign & pending jobs cleanly",
      pauseRes.data.campaign.Status === "PAUSED" &&
        resumeRes.data.campaign.Status === "RUNNING" &&
        cancelRes.data.campaign.Status === "CANCELLED",
      {
        pause: pauseRes.data.campaign.Status,
        resume: resumeRes.data.campaign.Status,
        cancel: cancelRes.data.campaign.Status,
      }
    );

    // Scenario 24: Consent-Aware Automatic Fallback (OpenWA offline -> auto-queues & delivers concise SMS via TextBee)
    waBehavior = "OFFLINE";
    smsBehavior = "OK";
    await checkAllConnections();
    const fbCamp = await reqJson("POST", "/api/admin/communication/campaigns", {
      campaignName: "WA Primary with SMS Fallback",
      campaignType: "ACADEMIC",
      purposeCategory: "ACADEMIC",
      channelMode: "WHATSAPP",
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [1],
        recipientMode: "STUDENT",
        purposeCategory: "ACADEMIC",
      },
      whatsappMessageBody: "Detailed WhatsApp notice for {{studentName}}",
      smsMessageBody: "Concise SMS fallback for {{studentName}}",
    });
    await worker.processTick(); // Detects OpenWA offline -> triggers SMS fallback & dispatches SMS in same/next cycle!
    await worker.processTick();
    const fbJobs = state.queue.filter((q) => q.CampaignId === fbCamp.data.campaign.Id);
    const primaryJob = fbJobs.find((q) => !q.IsFallback);
    const fallbackSmsJob = fbJobs.find((q) => Boolean(q.IsFallback) && q.Channel === CHANNELS.SMS);
    waBehavior = "OK";
    await resetCircuitBreaker(COMPONENT_IDS.OPENWA);
    await checkAllConnections();
    assertScenario(
      24,
      "When OpenWA is offline, WhatsApp job triggers automatic SMS fallback via TextBee cleanly",
      primaryJob?.Status === JOB_STATUSES.FALLBACK_TRIGGERED &&
        fallbackSmsJob?.Status === JOB_STATUSES.ACCEPTED,
      fbJobs.map((j) => ({ ch: j.Channel, fb: j.IsFallback, st: j.Status }))
    );

    // Scenario 25: Rate-Limit (HTTP 429) on OpenWA auto-pauses active campaign & opens protection
    // Drain any prior unrelated pending jobs first
    for (let i = 0; i < 4; i++) await worker.processTick();
    const rlCamp = await reqJson("POST", "/api/admin/communication/campaigns", {
      campaignName: "Rate Limit Test Campaign",
      campaignType: "BULK",
      purposeCategory: "ACADEMIC",
      channelMode: "WHATSAPP",
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [1],
        recipientMode: "STUDENT",
      },
      whatsappMessageBody: "Hello {{studentName}}",
    });
    waBehavior = "RATE_LIMITED";
    await worker.processTick();
    const rlCampRow = state.campaigns.find((c) => c.Id === rlCamp.data.campaign.Id);
    waBehavior = "OK";
    await resetCircuitBreaker(COMPONENT_IDS.OPENWA);
    await checkAllConnections();
    assertScenario(
      25,
      "Provider HTTP 429 RATE_LIMITED automatically pauses campaign to protect institute WhatsApp number",
      rlCampRow?.Status === CAMPAIGN_STATES.PAUSED,
      rlCampRow?.Status
    );

    // Scenario 26: Post-Send Ambiguous Timeout marks job AMBIGUOUS (never blind-retried!) + Admin Manual Reconcile
    const ambCamp = await reqJson("POST", "/api/admin/communication/campaigns", {
      campaignName: "Ambiguous Timeout Safety Test",
      campaignType: "ACADEMIC",
      purposeCategory: "ACADEMIC",
      channelMode: "WHATSAPP",
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [5],
        recipientMode: "STUDENT",
      },
      whatsappMessageBody: "Important exam update for {{studentName}}",
    });
    waBehavior = "TIMEOUT_AMBIGUOUS";
    await worker.processTick();
    waBehavior = "OK";
    await resetCircuitBreaker(COMPONENT_IDS.OPENWA);
    const ambJob = state.queue.find((q) => q.CampaignId === ambCamp.data.campaign.Id);
    const wasMarkedAmbiguous = ambJob?.Status === JOB_STATUSES.AMBIGUOUS;

    const recRes = await reqJson("POST", `/api/admin/communication/queue/${ambJob.Id}/reconcile`, {
      confirmedDelivered: true,
    });
    assertScenario(
      26,
      "Post-transmit socket timeout marks job AMBIGUOUS (preventing duplicate send) & supports admin reconciliation",
      wasMarkedAmbiguous && recRes.status === 200 && ambJob.Status === JOB_STATUSES.DELIVERED,
      { wasMarkedAmbiguous, after: ambJob?.Status }
    );

    // Scenario 27: Stale Worker Lock Recovery after simulated worker crash
    const crashedJobId = state.nextQueueId++;
    state.queue.push({
      Id: crashedJobId,
      NotificationEventId: "evt_crashed_lock",
      CampaignId: null,
      IdempotencyKey: "stale-lock-test-job",
      StudentId: 5,
      RecipientType: "STUDENT",
      RecipientName: "Neha Gupta",
      RecipientPhone: "+919810055551",
      PurposeCategory: "ACADEMIC",
      Channel: "SMS",
      Provider: "TEXTBEE",
      MessageBody: "Recovered after crash",
      Status: "PROCESSING",
      Priority: 9,
      RetryCount: 0,
      MaxRetries: 3,
      NextRetryAt: null,
      ScheduledAt: null,
      LockedBy: "dead-worker-99",
      LockedAt: new Date(Date.now() - 300000),
      LockExpiresAt: new Date(Date.now() - 10000), // expired 10s ago
      CreatedAt: new Date(),
      UpdatedAt: new Date(),
    });
    await worker.processTick(); // Recovers expired lock & processes SMS!
    const recoveredJob = state.queue.find((q) => q.Id === crashedJobId);
    assertScenario(
      27,
      "Expired PROCESSING worker locks are automatically recovered to RETRYING and delivered",
      recoveredJob?.Status === JOB_STATUSES.ACCEPTED,
      recoveredJob
    );

    // Scenario 28: Worker survives SQL Server outage with backoff & resumes cleanly when SQL reconnects
    setSqlDown(true);
    const outageTick = await worker.processTick();
    setSqlDown(false);
    const recoveryTick = await worker.processTick();
    assertScenario(
      28,
      "NotificationWorker survives SQL Server disconnect without crashing & auto-recovers on reconnect",
      outageTick.status === "DB_OFFLINE" &&
        recoveryTick.status === "OK" &&
        Boolean(recoveryTick.reconnectedRecovery),
      { outageTick, recoveryTick }
    );

    // Scenario 29: 10-Step Preflight blocks immediate launch when all selected gateways are offline
    waBehavior = "OFFLINE";
    smsBehavior = "OFFLINE";
    const blockedPreflight = await reqJson("POST", "/api/admin/communication/preflight", {
      campaignType: "BULK",
      purposeCategory: "ACADEMIC",
      channelMode: "BOTH",
      audienceParams: {
        audienceFilter: "CUSTOM_SELECTED",
        studentIds: [1],
        recipientMode: "STUDENT",
      },
      whatsappMessageBody: "Test",
      smsMessageBody: "Test",
    });
    waBehavior = "OK";
    smsBehavior = "OK";
    await checkAllConnections();
    assertScenario(
      29,
      "10-Point Preflight Checker blocks immediate launch when all selected gateways are offline",
      blockedPreflight.status === 200 && blockedPreflight.data.ready === false,
      blockedPreflight.data?.blockingErrors
    );

    // Scenario 30: Sending Time Estimation Engine returns realistic parallel duration & formatted ETA
    const validPreflight = await reqJson("POST", "/api/admin/communication/preflight", {
      campaignType: "BULK",
      purposeCategory: "ACADEMIC",
      channelMode: "BOTH",
      audienceParams: {
        audienceFilter: "ALL_ACTIVE_STUDENTS",
        recipientMode: "BOTH",
      },
      whatsappMessageBody: "Hello {{studentName}}",
      smsMessageBody: "Hello {{studentName}}",
    });
    assertScenario(
      30,
      "Sending Time Estimation Engine computes channel-specific & parallel completion ETA",
      validPreflight.data.ready === true &&
        typeof validPreflight.data.timeEstimate?.formattedDuration === "string",
      validPreflight.data?.timeEstimate
    );

    // Scenario 31: Campaign CSV Report Export streams valid UTF-8 CSV attachment
    const csvRes = await reqJson("GET", `/api/admin/communication/campaigns/${cid}/export`);
    assertScenario(
      31,
      "Campaign CSV report export generates downloadable delivery report with headers",
      csvRes.status === 200 &&
        typeof csvRes.data === "string" &&
        csvRes.data.includes("JobId,EventId,RegistrationNumber,RecipientName"),
      csvRes.data.slice(0, 120)
    );

    // Scenario 32: RBAC Authorization — Non-admin forbidden from admin communication routes; student can only view own history
    currentActor = { UserId: 50, UserName: "CITN/26/0001", UserTypeId: 3, StudentId: 1, role: "student" };
    const studentBlockedAdmin = await reqJson("GET", "/api/admin/communication/overview");
    const studentOwnHistory = await reqJson("GET", "/api/students/1/communications");
    const studentOtherBlocked = await reqJson("GET", "/api/students/5/communications");
    currentActor = { UserId: 1, UserName: "admin", UserTypeId: 1, role: "admin" };
    assertScenario(
      32,
      "RBAC strictly blocks students from Admin Center & cross-student history while allowing self history",
      studentBlockedAdmin.status === 403 &&
        studentOwnHistory.status === 200 &&
        studentOtherBlocked.status === 403,
      {
        adminRoute: studentBlockedAdmin.status,
        own: studentOwnHistory.status,
        other: studentOtherBlocked.status,
      }
    );
  } catch (err) {
    failed++;
    console.error("UNEXPECTED SUITE EXCEPTION:", err);
  } finally {
    providers.clearMockProviders();
    invalidateSettingsCache();
    mssql.Transaction = OrigTransaction;
    mssql.Request = OrigRequest;
    console.log(`\n=============================================================`);
    console.log(`CITN COMMUNICATION SUITE SUMMARY: ${passed} passed, ${failed} failed`);
    console.log(`=============================================================\n`);
    server.close(() => process.exit(failed > 0 ? 1 : 0));
  }
});
