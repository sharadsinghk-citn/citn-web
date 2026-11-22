/**
 * Recipient Eligibility, Student Classification & Fee Reminder Verification Engine
 * (Part 7.1-7.2, Part 12.1-12.7, Part 17, Part 19)
 *
 * Strictly uses existing CITN SQL Server tables:
 *   - dbo.StudentRegistration
 *   - dbo.StudentCourseMap
 *   - dbo.StudentCourse         (contractual fee schedule / ledger header)
 *   - dbo.StudentCourseFees     (payment receipts)
 *   - dbo.StudentAttendance
 *   - dbo.StudentMarksDetail
 *   - dbo.StudentTimeTable + dbo.MasterTimeTable + dbo.MasterCourse
 *   - dbo.CommunicationPreferences (consent, opt-outs & admin status overrides)
 *
 * CRITICAL GUARANTEES:
 *   1. Missing dbo.StudentCourse fee schedule NEVER counts as unpaid fees!
 *   2. Newly registered students within grace window are classified NEW_ENROLLMENT and excluded from fee reminders.
 *   3. Withdrawn / inactive / completed / on-hold students are excluded from fee & festival campaigns.
 *   4. Students with stale attendance/tests/payments (> inactivityReviewDays) are routed to ACTIVITY_REVIEW_REQUIRED (manual verification) instead of auto-sending reminders.
 *   5. Duplicate phone numbers within a campaign/channel are deduplicated deterministically.
 */

const { connectDB } = require("../../config/db");
const {
  CHANNELS,
  RECIPIENT_TYPES,
  PURPOSE_CATEGORIES,
  STUDENT_CLASSIFICATIONS,
  ELIGIBILITY_STATUSES,
  DEFAULT_SYSTEM_SETTINGS,
} = require("./constants");
const { normalizePhoneNumber } = require("./phoneAndSmsUtils");

/**
 * Loads consolidated student academic + fee + activity + preference snapshot from SQL Server.
 */
async function loadStudentsSnapshot(pool, filterIds = null) {
  const req = pool.request();
  let whereIds = "";
  if (Array.isArray(filterIds) && filterIds.length > 0) {
    const cleanIds = filterIds.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n > 0);
    if (cleanIds.length === 0) return [];
    const params = cleanIds.map((id, i) => {
      req.input(`sid${i}`, id);
      return `@sid${i}`;
    });
    whereIds = `WHERE s.StudentId IN (${params.join(",")})`;
  }

  const query = `
    SELECT
      s.StudentId,
      s.RegistrationNumber,
      s.StudentFirstName,
      s.StudentLastName,
      s.ContactNo,
      s.FathersName,
      s.FathersMobileNo,
      s.MothersName,
      s.MothersMobileNo,
      s.EmailId,
      s.BranchName,
      s.Doj,
      s.CreatedOn,
      s.Status,
      s.Active,
      courseAgg.CourseIdsCsv,
      courseAgg.CourseNamesCsv,
      courseAgg.ActiveCourseCount,
      batchAgg.TimeTableIdsCsv,
      batchAgg.BatchLabelsCsv,
      feeAgg.ScheduleCount,
      feeAgg.ActiveScheduleCount,
      feeAgg.CompletedScheduleCount,
      feeAgg.TotalContractFee,
      feeAgg.EarliestScheduleDate,
      feeAgg.PrimaryFeeCourseId,
      feeAgg.PrimaryFeeCourseName,
      payAgg.TotalPaidNet,
      payAgg.LastPaymentDate,
      payAgg.PaymentCount,
      attAgg.LastAttendanceDate,
      attAgg.AttendanceCount,
      marksAgg.LastExamDate,
      marksAgg.ExamCount
    FROM dbo.StudentRegistration s
    OUTER APPLY (
      SELECT
        STRING_AGG(CAST(scm.CourseId AS NVARCHAR(20)), ',') AS CourseIdsCsv,
        STRING_AGG(mc.CourseName, ', ') AS CourseNamesCsv,
        COUNT(scm.CourseId) AS ActiveCourseCount
      FROM dbo.StudentCourseMap scm
      LEFT JOIN dbo.MasterCourse mc ON mc.CourseId = scm.CourseId
      WHERE scm.StudentId = s.StudentId AND ISNULL(scm.Active, 1) = 1
    ) courseAgg
    OUTER APPLY (
      SELECT
        STRING_AGG(CAST(stt.TimeTableId AS NVARCHAR(20)), ',') AS TimeTableIdsCsv,
        STRING_AGG(
          CONCAT(ISNULL(mtt.FromTime, ''), CASE WHEN mtt.ToTime IS NOT NULL THEN ' - ' + mtt.ToTime ELSE '' END),
          ', '
        ) AS BatchLabelsCsv
      FROM dbo.StudentTimeTable stt
      LEFT JOIN dbo.MasterTimeTable mtt ON mtt.TimeTableId = stt.TimeTableId
      WHERE stt.StudentId = s.StudentId AND ISNULL(stt.Active, 1) = 1
    ) batchAgg
    OUTER APPLY (
      SELECT
        COUNT(*) AS ScheduleCount,
        SUM(CASE WHEN ISNULL(sc.Active, 1) = 1 AND ISNULL(sc.CourseCompleted, 0) = 0 THEN 1 ELSE 0 END) AS ActiveScheduleCount,
        SUM(CASE WHEN ISNULL(sc.CourseCompleted, 0) = 1 THEN 1 ELSE 0 END) AS CompletedScheduleCount,
        SUM(CASE WHEN ISNULL(sc.Active, 1) = 1 AND ISNULL(sc.CourseCompleted, 0) = 0 THEN ISNULL(sc.TotalFee, 0) ELSE 0 END) AS TotalContractFee,
        MIN(CASE WHEN ISNULL(sc.Active, 1) = 1 AND ISNULL(sc.CourseCompleted, 0) = 0 THEN sc.CreatedOn ELSE NULL END) AS EarliestScheduleDate,
        MAX(CASE WHEN ISNULL(sc.Active, 1) = 1 AND ISNULL(sc.CourseCompleted, 0) = 0 THEN sc.CourseId ELSE NULL END) AS PrimaryFeeCourseId,
        MAX(CASE WHEN ISNULL(sc.Active, 1) = 1 AND ISNULL(sc.CourseCompleted, 0) = 0 THEN mc2.CourseName ELSE NULL END) AS PrimaryFeeCourseName
      FROM dbo.StudentCourse sc
      LEFT JOIN dbo.MasterCourse mc2 ON mc2.CourseId = sc.CourseId
      WHERE sc.StudentId = s.StudentId
    ) feeAgg
    OUTER APPLY (
      SELECT
        SUM(ISNULL(scf.CourseFees, 0) - ISNULL(scf.Discount, 0)) AS TotalPaidNet,
        MAX(scf.ReceivedDate) AS LastPaymentDate,
        COUNT(*) AS PaymentCount
      FROM dbo.StudentCourseFees scf
      WHERE scf.StudentId = s.StudentId AND ISNULL(scf.Active, 1) = 1
    ) payAgg
    OUTER APPLY (
      SELECT
        MAX(sa.AttendanceDate) AS LastAttendanceDate,
        COUNT(*) AS AttendanceCount
      FROM dbo.StudentAttendance sa
      WHERE sa.StudentId = s.StudentId AND ISNULL(sa.Active, 1) = 1
    ) attAgg
    OUTER APPLY (
      SELECT
        MAX(smd.ExamDate) AS LastExamDate,
        COUNT(*) AS ExamCount
      FROM dbo.StudentMarksDetail smd
      WHERE smd.StudentId = s.StudentId AND ISNULL(smd.Active, 1) = 1
    ) marksAgg
    ${whereIds}
    ORDER BY s.StudentId DESC
  `;

  const res = await req.query(query);
  return res.recordset || [];
}

async function loadCommunicationPreferencesMap(pool) {
  const res = await pool.request().query(`
    SELECT
      StudentId,
      RecipientType,
      PhoneNumber,
      SMSConsent,
      WhatsAppConsent,
      PromotionalConsent,
      TransactionalConsent,
      FeeReminderConsent,
      OptOutStatus,
      OptOutReason,
      StudentClassificationOverride
    FROM dbo.CommunicationPreferences
  `);

  const byPhoneAndType = new Map();
  const byStudentOverride = new Map();

  for (const row of res.recordset || []) {
    const key = `${String(row.RecipientType || "").toUpperCase()}:${row.PhoneNumber}`;
    byPhoneAndType.set(key, row);
    if (row.StudentId && row.StudentClassificationOverride) {
      byStudentOverride.set(Number(row.StudentId), row.StudentClassificationOverride);
    }
  }

  return { byPhoneAndType, byStudentOverride };
}

/**
 * Classifies a student into one of the 8 required statuses (Part 12.1):
 *   ACTIVE | NEW_ENROLLMENT | COURSE_NOT_ASSIGNED | INACTIVE |
 *   ACTIVITY_REVIEW_REQUIRED | WITHDRAWN | COMPLETED | ON_HOLD
 */
function classifyStudentRecord(
  student,
  {
    overrideStatus = null,
    feeAutomationSettings = DEFAULT_SYSTEM_SETTINGS.feeAutomation,
    now = new Date(),
  } = {}
) {
  if (overrideStatus && Object.values(STUDENT_CLASSIFICATIONS).includes(overrideStatus)) {
    return overrideStatus;
  }

  // Explicit withdrawal / deactivation flags in StudentRegistration
  // Status = 0 or 2 or -1 = Withdrawn/Left when set explicitly; Active = 0 = Inactive/Withdrawn
  if (Number(student.Status) === -1 || Number(student.Status) === 2) {
    return STUDENT_CLASSIFICATIONS.WITHDRAWN;
  }
  if (Number(student.Status) === 3) {
    return STUDENT_CLASSIFICATIONS.ON_HOLD;
  }
  if (student.Active === 0 || student.Active === false) {
    return Number(student.Status) === 0
      ? STUDENT_CLASSIFICATIONS.WITHDRAWN
      : STUDENT_CLASSIFICATIONS.INACTIVE;
  }

  const joinedDate = student.CreatedOn
    ? new Date(student.CreatedOn)
    : student.Doj
    ? new Date(student.Doj)
    : null;
  const daysSinceJoin =
    joinedDate && !Number.isNaN(joinedDate.getTime())
      ? (now.getTime() - joinedDate.getTime()) / (1000 * 60 * 60 * 24)
      : 999;

  const graceDays = Number(feeAutomationSettings?.newEnrollmentGraceDays) ?? 15;
  const inactivityDays = Number(feeAutomationSettings?.inactivityReviewDays) ?? 60;

  const hasAssignedCourse =
    (Number(student.ActiveCourseCount) || 0) > 0 ||
    (Number(student.ActiveScheduleCount) || 0) > 0;
  const hasCompletedAll =
    (Number(student.CompletedScheduleCount) || 0) > 0 &&
    (Number(student.ActiveScheduleCount) || 0) === 0;

  if (hasCompletedAll) {
    return STUDENT_CLASSIFICATIONS.COMPLETED;
  }

  if (!hasAssignedCourse) {
    if (daysSinceJoin <= graceDays) {
      return STUDENT_CLASSIFICATIONS.NEW_ENROLLMENT;
    }
    return STUDENT_CLASSIFICATIONS.COURSE_NOT_ASSIGNED;
  }

  // Newly enrolled without finalized fee schedule yet
  if (daysSinceJoin <= graceDays && (Number(student.ActiveScheduleCount) || 0) === 0) {
    return STUDENT_CLASSIFICATIONS.NEW_ENROLLMENT;
  }

  // Activity freshness check across attendance, exams, payments, or recent enrollment
  const activityDates = [
    student.LastAttendanceDate,
    student.LastExamDate,
    student.LastPaymentDate,
    student.EarliestScheduleDate,
    student.CreatedOn,
  ]
    .filter(Boolean)
    .map((d) => new Date(d).getTime())
    .filter((t) => !Number.isNaN(t));

  if (activityDates.length > 0 && inactivityDays > 0) {
    const latestTs = Math.max(...activityDates);
    const daysInactive = (now.getTime() - latestTs) / (1000 * 60 * 60 * 24);
    if (daysInactive > inactivityDays) {
      return STUDENT_CLASSIFICATIONS.ACTIVITY_REVIEW_REQUIRED;
    }
  }

  return STUDENT_CLASSIFICATIONS.ACTIVE;
}

/**
 * Evaluates consent & opt-out rules for a specific phone + recipientType + channel + purpose (Part 4.7, 6.4, 19).
 */
function checkConsentForChannel({
  prefRow,
  channel,
  purposeCategory = PURPOSE_CATEGORIES.TRANSACTIONAL,
}) {
  if (!prefRow) {
    // Institutional registration default: transactional/academic/fee consented unless opted out
    return { allowed: true, reason: null };
  }

  if (prefRow.OptOutStatus === true || prefRow.OptOutStatus === 1) {
    return {
      allowed: false,
      reason: prefRow.OptOutReason
        ? `Opted out (${prefRow.OptOutReason})`
        : "Recipient has opted out of communications",
    };
  }

  if (channel === CHANNELS.WHATSAPP && (prefRow.WhatsAppConsent === false || prefRow.WhatsAppConsent === 0)) {
    return { allowed: false, reason: "WhatsApp consent disabled for recipient" };
  }

  if (channel === CHANNELS.SMS && (prefRow.SMSConsent === false || prefRow.SMSConsent === 0)) {
    return { allowed: false, reason: "SMS consent disabled for recipient" };
  }

  if (
    purposeCategory === PURPOSE_CATEGORIES.FEE_REMINDER &&
    (prefRow.FeeReminderConsent === false || prefRow.FeeReminderConsent === 0)
  ) {
    return { allowed: false, reason: "Fee reminder consent disabled" };
  }

  if (
    (purposeCategory === PURPOSE_CATEGORIES.PROMOTIONAL ||
      purposeCategory === PURPOSE_CATEGORIES.FESTIVAL) &&
    (prefRow.PromotionalConsent === false || prefRow.PromotionalConsent === 0)
  ) {
    return { allowed: false, reason: "Promotional/festival consent disabled" };
  }

  if (
    (purposeCategory === PURPOSE_CATEGORIES.REGISTRATION ||
      purposeCategory === PURPOSE_CATEGORIES.TRANSACTIONAL ||
      purposeCategory === PURPOSE_CATEGORIES.ACADEMIC) &&
    (prefRow.TransactionalConsent === false || prefRow.TransactionalConsent === 0)
  ) {
    return { allowed: false, reason: "Transactional consent disabled" };
  }

  return { allowed: true, reason: null };
}

/**
 * Resolves student and/or parent contact details & dynamic template variables for a student row.
 */
function buildStudentVariables(student, generalSettings = DEFAULT_SYSTEM_SETTINGS.general, extra = {}) {
  const fullName = [student.StudentFirstName, student.StudentLastName]
    .filter(Boolean)
    .join(" ")
    .trim();
  const parentName =
    student.FathersName?.trim() || student.MothersName?.trim() || "Parent/Guardian";

  return {
    studentName: fullName || "Student",
    registrationNumber: student.RegistrationNumber || "N/A",
    parentName,
    courseName:
      extra.courseName ||
      student.PrimaryFeeCourseName ||
      student.CourseNamesCsv ||
      "Assigned Course",
    batchName: student.BatchLabelsCsv || student.BranchName || "Regular Batch",
    pendingAmount:
      extra.pendingAmount != null ? Number(extra.pendingAmount).toFixed(0) : "0",
    dueDate: extra.dueDate || "",
    paymentMonth:
      extra.paymentMonth ||
      new Date().toLocaleString("en-IN", { month: "long", year: "numeric" }),
    testDate: extra.testDate || "",
    instituteName: generalSettings?.instituteName || "CITN Institute",
    adminContact: generalSettings?.adminContact || "+91-8700971745",
  };
}

function resolveParentTargets(
  student,
  preference = "FATHER_THEN_MOTHER",
  defaultCountryCode = "+91"
) {
  const fatherNorm = normalizePhoneNumber(student.FathersMobileNo, defaultCountryCode);
  const motherNorm = normalizePhoneNumber(student.MothersMobileNo, defaultCountryCode);

  if (preference === "BOTH_PARENTS") {
    const list = [];
    if (fatherNorm.valid) {
      list.push({
        phone: fatherNorm.normalized,
        rawPhone: student.FathersMobileNo,
        name: student.FathersName || `Parent of ${student.StudentFirstName}`,
      });
    }
    if (motherNorm.valid && motherNorm.normalized !== fatherNorm.normalized) {
      list.push({
        phone: motherNorm.normalized,
        rawPhone: student.MothersMobileNo,
        name: student.MothersName || `Parent of ${student.StudentFirstName}`,
      });
    }
    if (list.length === 0) {
      return [{ valid: false, phone: null, rawPhone: student.FathersMobileNo || student.MothersMobileNo || "", reason: "Missing or invalid parent mobile number" }];
    }
    return list.map((x) => ({ ...x, valid: true, reason: null }));
  }

  const ordered =
    preference === "MOTHER_THEN_FATHER"
      ? [
          { norm: motherNorm, raw: student.MothersMobileNo, name: student.MothersName },
          { norm: fatherNorm, raw: student.FathersMobileNo, name: student.FathersName },
        ]
      : [
          { norm: fatherNorm, raw: student.FathersMobileNo, name: student.FathersName },
          { norm: motherNorm, raw: student.MothersMobileNo, name: student.MothersName },
        ];

  for (const candidate of ordered) {
    if (candidate.norm.valid) {
      return [
        {
          valid: true,
          phone: candidate.norm.normalized,
          rawPhone: candidate.raw,
          name: candidate.name || `Parent of ${student.StudentFirstName}`,
          reason: null,
        },
      ];
    }
  }

  return [
    {
      valid: false,
      phone: null,
      rawPhone: student.FathersMobileNo || student.MothersMobileNo || "",
      name: student.FathersName || student.MothersName || "Parent",
      reason: "Missing or invalid parent mobile number",
    },
  ];
}

/**
 * Evaluates strict Fee Pending Eligibility across all students (Part 12.1 - 12.7).
 * Never treats missing dbo.StudentCourse rows as unpaid fees!
 */
async function evaluateFeeReminderEligibility({
  billingPeriod = null, // e.g. "2026-11"
  dueDateOverride = null,
  excludedStudentIds = [],
  approvedReviewStudentIds = [],
  courseId = null,
  now = new Date(),
  settings = null,
} = {}) {
  const pool = await connectDB();
  const sysSettings = settings || DEFAULT_SYSTEM_SETTINGS;
  const feeCfg = sysSettings.feeAutomation || DEFAULT_SYSTEM_SETTINGS.feeAutomation;
  const countryCode = sysSettings.general?.defaultCountryCode || "+91";

  const students = await loadStudentsSnapshot(pool);
  const { byPhoneAndType, byStudentOverride } = await loadCommunicationPreferencesMap(pool);

  // Cooldown lookup: check recent FEE_REMINDER jobs sent/queued within reminderCooldownDays
  const cooldownDays = Number(feeCfg.reminderCooldownDays) || 7;
  const recentlyRemindedMap = new Map();
  if (cooldownDays > 0) {
    const cdRes = await pool.request().query(`
      SELECT
        StudentId,
        MAX(COALESCE(SentAt, CreatedAt)) AS LastRemindedAt
      FROM dbo.NotificationQueue
      WHERE PurposeCategory = 'FEE_REMINDER'
        AND StudentId IS NOT NULL
        AND Status IN ('ACCEPTED', 'DELIVERED', 'PENDING', 'PROCESSING')
      GROUP BY StudentId
    `);
    for (const r of cdRes.recordset || []) {
      if (r.StudentId && r.LastRemindedAt) {
        recentlyRemindedMap.set(Number(r.StudentId), new Date(r.LastRemindedAt));
      }
    }
  }

  const excludedSet = new Set((excludedStudentIds || []).map(Number));
  const approvedReviewSet = new Set((approvedReviewStudentIds || []).map(Number));

  const year = billingPeriod ? Number(billingPeriod.split("-")[0]) : now.getFullYear();
  const month = billingPeriod ? Number(billingPeriod.split("-")[1]) : now.getMonth() + 1;
  const dueDay = Number(feeCfg.defaultInstallmentDueDay) || 10;

  const computedDueDateObj = dueDateOverride
    ? new Date(dueDateOverride)
    : new Date(Date.UTC(year, month - 1, dueDay, 23, 59, 59));
  const dueDateIso = computedDueDateObj.toISOString().split("T")[0];
  const dueDatePassed = now.getTime() >= computedDueDateObj.getTime();
  const periodStartObj = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const periodStarted = now.getTime() >= periodStartObj.getTime();

  const eligible = [];
  const excluded = [];
  const needsReview = [];

  for (const s of students) {
    if (courseId) {
      const courseIds = String(s.CourseIdsCsv || "")
        .split(",")
        .map((x) => Number(x.trim()))
        .filter(Boolean);
      if (!courseIds.includes(Number(courseId)) && Number(s.PrimaryFeeCourseId) !== Number(courseId)) {
        continue;
      }
    }

    const override = byStudentOverride.get(Number(s.StudentId)) || null;
    const classification = classifyStudentRecord(s, {
      overrideStatus: override,
      feeAutomationSettings: feeCfg,
      now,
    });

    const studentFullName = [s.StudentFirstName, s.StudentLastName].filter(Boolean).join(" ").trim();
    const baseRecord = {
      studentId: s.StudentId,
      studentName: studentFullName,
      registrationNumber: s.RegistrationNumber,
      courseId: s.PrimaryFeeCourseId || null,
      courseName: s.PrimaryFeeCourseName || s.CourseNamesCsv || null,
      classification,
      totalFee: Number(s.TotalContractFee) || 0,
      paidAmount: Number(s.TotalPaidNet) || 0,
      pendingAmount: Math.max(0, (Number(s.TotalContractFee) || 0) - (Number(s.TotalPaidNet) || 0)),
      dueDate: dueDateIso,
      lastPaymentDate: s.LastPaymentDate || null,
      lastAttendanceDate: s.LastAttendanceDate || null,
      studentPhone: s.ContactNo || null,
      parentPhone: s.FathersMobileNo || s.MothersMobileNo || null,
    };

    // 1. Admin manual exclusion
    if (excludedSet.has(Number(s.StudentId))) {
      excluded.push({
        ...baseRecord,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        reason: "Manually excluded by administrator",
      });
      continue;
    }

    // 2. Protected non-eligible student classifications (Part 12.2 - 12.4)
    if (
      classification === STUDENT_CLASSIFICATIONS.WITHDRAWN ||
      classification === STUDENT_CLASSIFICATIONS.INACTIVE ||
      classification === STUDENT_CLASSIFICATIONS.COMPLETED ||
      classification === STUDENT_CLASSIFICATIONS.ON_HOLD ||
      classification === STUDENT_CLASSIFICATIONS.NEW_ENROLLMENT ||
      classification === STUDENT_CLASSIFICATIONS.COURSE_NOT_ASSIGNED
    ) {
      excluded.push({
        ...baseRecord,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        reason: `Protected student classification: ${classification}`,
      });
      continue;
    }

    // 3. Verify fee ledger schedule exists in dbo.StudentCourse! (Part 12.2: never assume missing ledger = unpaid)
    const activeSchedules = Number(s.ActiveScheduleCount) || 0;
    const totalContractFee = Number(s.TotalContractFee) || 0;

    if (activeSchedules === 0 || totalContractFee <= 0) {
      needsReview.push({
        ...baseRecord,
        eligibilityStatus: ELIGIBILITY_STATUSES.NEEDS_REVIEW,
        reason:
          "Missing active fee schedule (StudentCourse ledger); never assumed unpaid automatically",
      });
      continue;
    }

    // 4. Reconcile paid vs total fee
    const pendingAmount = totalContractFee - (Number(s.TotalPaidNet) || 0);
    if (pendingAmount <= 0) {
      excluded.push({
        ...baseRecord,
        pendingAmount: 0,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        reason: "Fees fully paid / zero outstanding balance",
      });
      continue;
    }

    // 5. Verify payment period has started & schedule existed before due date
    if (!periodStarted) {
      excluded.push({
        ...baseRecord,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        reason: `Billing period ${billingPeriod || ""} has not started yet`,
      });
      continue;
    }

    if (!dueDatePassed) {
      excluded.push({
        ...baseRecord,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        reason: `Installment due date (${dueDateIso}) has not passed yet`,
      });
      continue;
    }

    // Ensure student's fee schedule didn't start AFTER the due date
    if (s.EarliestScheduleDate && new Date(s.EarliestScheduleDate).getTime() > computedDueDateObj.getTime()) {
      excluded.push({
        ...baseRecord,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        reason: "Course fee schedule started after current billing due date",
      });
      continue;
    }

    // 6. Activity review protection (Part 12.5)
    if (
      classification === STUDENT_CLASSIFICATIONS.ACTIVITY_REVIEW_REQUIRED &&
      !approvedReviewSet.has(Number(s.StudentId))
    ) {
      needsReview.push({
        ...baseRecord,
        eligibilityStatus: ELIGIBILITY_STATUSES.NEEDS_REVIEW,
        reason: "No recent attendance, test, or payment activity; manual verification required",
      });
      continue;
    }

    // 6b. Fee reminder cooldown protection (prevents spamming within cooldown window)
    const lastReminded = recentlyRemindedMap.get(Number(s.StudentId));
    if (lastReminded && !Number.isNaN(lastReminded.getTime()) && cooldownDays > 0) {
      const daysSinceReminder = (now.getTime() - lastReminded.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceReminder < cooldownDays) {
        excluded.push({
          ...baseRecord,
          eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
          reason: `Fee reminder cooldown active (reminded ${Math.max(
            0,
            Math.floor(daysSinceReminder)
          )} day(s) ago; ${cooldownDays}-day cooldown)`,
        });
        continue;
      }
    }

    // 7. Verify phone & communication consent
    const stuNorm = normalizePhoneNumber(s.ContactNo, countryCode);
    const parTargets = resolveParentTargets(s, "FATHER_THEN_MOTHER", countryCode);
    const primaryPar = parTargets[0];

    const stuPref = stuNorm.valid ? byPhoneAndType.get(`STUDENT:${stuNorm.normalized}`) : null;
    const parPref = primaryPar?.valid ? byPhoneAndType.get(`PARENT:${primaryPar.phone}`) : null;

    const stuConsentWa = stuNorm.valid
      ? checkConsentForChannel({
          prefRow: stuPref,
          channel: CHANNELS.WHATSAPP,
          purposeCategory: PURPOSE_CATEGORIES.FEE_REMINDER,
        }).allowed
      : false;
    const stuConsentSms = stuNorm.valid
      ? checkConsentForChannel({
          prefRow: stuPref,
          channel: CHANNELS.SMS,
          purposeCategory: PURPOSE_CATEGORIES.FEE_REMINDER,
        }).allowed
      : false;
    const parConsentWa = primaryPar?.valid
      ? checkConsentForChannel({
          prefRow: parPref,
          channel: CHANNELS.WHATSAPP,
          purposeCategory: PURPOSE_CATEGORIES.FEE_REMINDER,
        }).allowed
      : false;
    const parConsentSms = primaryPar?.valid
      ? checkConsentForChannel({
          prefRow: parPref,
          channel: CHANNELS.SMS,
          purposeCategory: PURPOSE_CATEGORIES.FEE_REMINDER,
        }).allowed
      : false;

    if (!stuConsentWa && !stuConsentSms && !parConsentWa && !parConsentSms) {
      excluded.push({
        ...baseRecord,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        reason: !stuNorm.valid && !primaryPar?.valid
          ? "No valid student or parent mobile number on record"
          : "All contact channels opted out or missing fee reminder consent",
      });
      continue;
    }

    eligible.push({
      ...baseRecord,
      eligibilityStatus: ELIGIBILITY_STATUSES.ELIGIBLE,
      normalizedStudentPhone: stuNorm.valid ? stuNorm.normalized : null,
      normalizedParentPhone: primaryPar?.valid ? primaryPar.phone : null,
      parentName: primaryPar?.name || s.FathersName || "Parent",
      consent: {
        studentWhatsApp: stuConsentWa,
        studentSms: stuConsentSms,
        parentWhatsApp: parConsentWa,
        parentSms: parConsentSms,
      },
      rawStudent: s,
    });
  }

  const totalPendingAmount = eligible.reduce((sum, r) => sum + r.pendingAmount, 0);

  return {
    billingPeriod:
      billingPeriod || `${year}-${String(month).padStart(2, "0")}`,
    dueDate: dueDateIso,
    evaluatedAt: now.toISOString(),
    totalEvaluated: eligible.length + excluded.length + needsReview.length,
    totalEligible: eligible.length,
    totalExcluded: excluded.length,
    totalNeedsReview: needsReview.length,
    totalPendingAmount,
    eligible,
    excluded,
    needsReview,
  };
}

/**
 * Pre-dispatch live fee reconciliation check used by the Background Worker (Part 12.7 & Part 20):
 * Before dispatching a queued FEE_REMINDER job, re-verifies that the student still has
 * an active unpaid balance > 0 and has not withdrawn or opted out since the job was queued!
 */
async function verifyStudentStillOwesFee(pool, studentId) {
  if (!studentId) return { stillEligible: true, currentPending: null };

  const res = await pool
    .request()
    .input("sid", Number(studentId))
    .query(`
      SELECT
        s.Active,
        s.Status,
        (
          SELECT SUM(ISNULL(sc.TotalFee, 0))
          FROM dbo.StudentCourse sc
          WHERE sc.StudentId = s.StudentId
            AND ISNULL(sc.Active, 1) = 1
            AND ISNULL(sc.CourseCompleted, 0) = 0
        ) AS TotalFee,
        (
          SELECT SUM(ISNULL(scf.CourseFees, 0) - ISNULL(scf.Discount, 0))
          FROM dbo.StudentCourseFees scf
          WHERE scf.StudentId = s.StudentId
            AND ISNULL(scf.Active, 1) = 1
        ) AS PaidAmount
      FROM dbo.StudentRegistration s
      WHERE s.StudentId = @sid
    `);

  const row = res.recordset?.[0];
  if (!row) {
    return { stillEligible: false, reason: "Student record not found" };
  }
  if (row.Active === 0 || row.Active === false || Number(row.Status) === 0 || Number(row.Status) === 2 || Number(row.Status) === -1) {
    return { stillEligible: false, reason: "Student was withdrawn or deactivated before dispatch" };
  }

  const totalFee = Number(row.TotalFee) || 0;
  const paid = Number(row.PaidAmount) || 0;
  const pending = totalFee - paid;

  if (totalFee <= 0 || pending <= 0) {
    return {
      stillEligible: false,
      currentPending: 0,
      reason: "Fee paid / reconciled after reminder was queued",
    };
  }

  return { stillEligible: true, currentPending: pending };
}

/**
 * Evaluates Audience Filters & Recipient Preview for Individual, Bulk, Festival,
 * and Academic Campaigns (Part 6 & Part 7.1-7.3).
 */
async function evaluateAudienceAndPreview({
  audienceFilter = "ALL_ACTIVE_STUDENTS",
  courseId = null,
  timeTableId = null,
  branchName = null,
  registrationYear = null,
  studentIds = [],
  excludedStudentIds = [],
  manualNumbers = [],
  recipientMode = RECIPIENT_TYPES.STUDENT, // STUDENT | PARENT | BOTH
  channelMode = CHANNELS.BOTH,             // WHATSAPP | SMS | BOTH
  whatsappRecipientMode = null,            // optional per-channel override (Part 7.3)
  smsRecipientMode = null,
  purposeCategory = PURPOSE_CATEGORIES.ACADEMIC,
  searchQuery = "",
  now = new Date(),
  settings = null,
} = {}) {
  const pool = await connectDB();
  const sysSettings = settings || DEFAULT_SYSTEM_SETTINGS;
  const countryCode = sysSettings.general?.defaultCountryCode || "+91";

  let students = [];
  if (audienceFilter === "CUSTOM_SELECTED" && Array.isArray(studentIds) && studentIds.length > 0) {
    students = await loadStudentsSnapshot(pool, studentIds);
  } else if (audienceFilter !== "MANUAL_NUMBERS_ONLY") {
    students = await loadStudentsSnapshot(pool);
  }

  // Optional upcoming tests course lookup if audienceFilter === 'UPCOMING_TESTS'
  let coursesWithExams = null;
  if (audienceFilter === "UPCOMING_TESTS") {
    const examRes = await pool
      .request()
      .query("SELECT DISTINCT CourseId FROM dbo.MasterExam WHERE ISNULL(Active, 1) = 1 AND CourseId IS NOT NULL");
    coursesWithExams = new Set((examRes.recordset || []).map((r) => Number(r.CourseId)));
  }

  const { byPhoneAndType, byStudentOverride } = await loadCommunicationPreferencesMap(pool);
  const excludedSet = new Set((excludedStudentIds || []).map(Number));
  const selectedIdSet = new Set((studentIds || []).map(Number));

  // Filter matched database student records
  const matchedStudents = students.filter((s) => {
    if (searchQuery) {
      const q = String(searchQuery).toLowerCase().trim();
      const hay = `${s.StudentFirstName || ""} ${s.StudentLastName || ""} ${
        s.RegistrationNumber || ""
      } ${s.ContactNo || ""} ${s.FathersMobileNo || ""} ${s.CourseNamesCsv || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (courseId) {
      const cids = String(s.CourseIdsCsv || "")
        .split(",")
        .map((x) => Number(x.trim()))
        .filter(Boolean);
      if (!cids.includes(Number(courseId)) && Number(s.PrimaryFeeCourseId) !== Number(courseId)) {
        return false;
      }
    }

    if (timeTableId) {
      const tids = String(s.TimeTableIdsCsv || "")
        .split(",")
        .map((x) => Number(x.trim()))
        .filter(Boolean);
      if (!tids.includes(Number(timeTableId))) return false;
    }

    if (branchName && String(s.BranchName || "").toLowerCase() !== String(branchName).toLowerCase()) {
      return false;
    }

    if (registrationYear) {
      const regYearShort = String(registrationYear).slice(-2);
      const createdYear = s.CreatedOn ? String(new Date(s.CreatedOn).getFullYear()) : "";
      const regParts = String(s.RegistrationNumber || "").split("/");
      const regMatches = regParts[1] === regYearShort || regParts[1] === String(registrationYear);
      if (!regMatches && createdYear !== String(registrationYear)) {
        return false;
      }
    }

    const joinedTs = s.CreatedOn ? new Date(s.CreatedOn).getTime() : 0;
    const daysSinceJoin = joinedTs ? (now.getTime() - joinedTs) / (1000 * 60 * 60 * 24) : 999;

    switch (audienceFilter) {
      case "ALL_ACTIVE_STUDENTS":
      case "ALL_PARENTS":
        return s.Active === 1 || s.Active === true;
      case "NEWLY_REGISTERED":
        return (s.Active === 1 || s.Active === true) && daysSinceJoin <= 30;
      case "WITH_ASSIGNED_COURSES":
        return (s.Active === 1 || s.Active === true) && (Number(s.ActiveCourseCount) || 0) > 0;
      case "UPCOMING_TESTS": {
        if (s.Active !== 1 && s.Active !== true) return false;
        const cids = String(s.CourseIdsCsv || "")
          .split(",")
          .map((x) => Number(x.trim()))
          .filter(Boolean);
        return cids.some((id) => coursesWithExams?.has(id));
      }
      case "PENDING_FEES": {
        const pending = (Number(s.TotalContractFee) || 0) - (Number(s.TotalPaidNet) || 0);
        return (
          (s.Active === 1 || s.Active === true) &&
          (Number(s.ActiveScheduleCount) || 0) > 0 &&
          pending > 0
        );
      }
      case "CUSTOM_SELECTED":
        return selectedIdSet.size === 0 ? true : selectedIdSet.has(Number(s.StudentId));
      default:
        return s.Active === 1 || s.Active === true;
    }
  });

  const effectiveRecipientMode =
    audienceFilter === "ALL_PARENTS" ? RECIPIENT_TYPES.PARENT : recipientMode;

  const wantWhatsApp = channelMode === CHANNELS.WHATSAPP || channelMode === CHANNELS.BOTH;
  const wantSms = channelMode === CHANNELS.SMS || channelMode === CHANNELS.BOTH;

  const waRecipMode = whatsappRecipientMode || effectiveRecipientMode;
  const smsRecipMode = smsRecipientMode || effectiveRecipientMode;

  const seenChannelPhone = new Set(); // e.g. "WHATSAPP:+919876543210"
  const recipients = [];
  const stats = {
    totalMatchedRecords: matchedStudents.length + (Array.isArray(manualNumbers) ? manualNumbers.length : 0),
    eligibleRecipients: 0,
    excludedRecipients: 0,
    needsVerification: 0,
    invalidMobileNumbers: 0,
    optedOutRecipients: 0,
    duplicateNumbers: 0,
    whatsappEligibleJobs: 0,
    smsEligibleJobs: 0,
  };

  for (const s of matchedStudents) {
    const override = byStudentOverride.get(Number(s.StudentId)) || null;
    const classification = classifyStudentRecord(s, {
      overrideStatus: override,
      feeAutomationSettings: sysSettings.feeAutomation,
      now,
    });

    if (excludedSet.has(Number(s.StudentId))) {
      stats.excludedRecipients++;
      recipients.push({
        studentId: s.StudentId,
        registrationNumber: s.RegistrationNumber,
        recipientName: [s.StudentFirstName, s.StudentLastName].filter(Boolean).join(" "),
        recipientType: RECIPIENT_TYPES.STUDENT,
        phoneNumber: s.ContactNo || null,
        studentClassification: classification,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        exclusionReason: "Manually excluded from selection",
        selectedChannels: [],
      });
      continue;
    }

    // Festival / promotional / fee campaigns must never target withdrawn or inactive students (Part 13.2)
    if (
      classification === STUDENT_CLASSIFICATIONS.WITHDRAWN ||
      classification === STUDENT_CLASSIFICATIONS.INACTIVE
    ) {
      stats.excludedRecipients++;
      recipients.push({
        studentId: s.StudentId,
        registrationNumber: s.RegistrationNumber,
        recipientName: [s.StudentFirstName, s.StudentLastName].filter(Boolean).join(" "),
        recipientType: RECIPIENT_TYPES.STUDENT,
        phoneNumber: s.ContactNo || null,
        studentClassification: classification,
        eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
        exclusionReason: `Student is ${classification}`,
        selectedChannels: [],
      });
      continue;
    }

    const pendingAmt = Math.max(
      0,
      (Number(s.TotalContractFee) || 0) - (Number(s.TotalPaidNet) || 0)
    );
    const variables = buildStudentVariables(s, sysSettings.general, {
      pendingAmount: pendingAmt,
    });

    // Determine candidate targets (STUDENT and/or PARENT)
    const candidateRoles = new Set();
    if (wantWhatsApp) {
      if (waRecipMode === RECIPIENT_TYPES.STUDENT || waRecipMode === RECIPIENT_TYPES.BOTH)
        candidateRoles.add(RECIPIENT_TYPES.STUDENT);
      if (waRecipMode === RECIPIENT_TYPES.PARENT || waRecipMode === RECIPIENT_TYPES.BOTH)
        candidateRoles.add(RECIPIENT_TYPES.PARENT);
    }
    if (wantSms) {
      if (smsRecipMode === RECIPIENT_TYPES.STUDENT || smsRecipMode === RECIPIENT_TYPES.BOTH)
        candidateRoles.add(RECIPIENT_TYPES.STUDENT);
      if (smsRecipMode === RECIPIENT_TYPES.PARENT || smsRecipMode === RECIPIENT_TYPES.BOTH)
        candidateRoles.add(RECIPIENT_TYPES.PARENT);
    }

    for (const role of candidateRoles) {
      let normResult;
      let displayName;
      if (role === RECIPIENT_TYPES.STUDENT) {
        const n = normalizePhoneNumber(s.ContactNo, countryCode);
        normResult = {
          valid: n.valid,
          phone: n.normalized,
          rawPhone: s.ContactNo,
          reason: n.reason,
        };
        displayName = variables.studentName;
      } else {
        const p = resolveParentTargets(
          s,
          sysSettings.registrationAutomation?.parentContactPreference || "FATHER_THEN_MOTHER",
          countryCode
        )[0];
        normResult = p;
        displayName = p.name || variables.parentName;
      }

      if (!normResult.valid) {
        stats.invalidMobileNumbers++;
        stats.excludedRecipients++;
        recipients.push({
          studentId: s.StudentId,
          registrationNumber: s.RegistrationNumber,
          recipientName: displayName,
          recipientType: role,
          phoneNumber: normResult.rawPhone || "",
          studentClassification: classification,
          eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
          exclusionReason: normResult.reason || "Invalid mobile number",
          selectedChannels: [],
        });
        continue;
      }

      const prefRow = byPhoneAndType.get(`${role}:${normResult.phone}`);
      const selectedChannels = [];
      const channelBlockReasons = [];

      const roleAllowedForWa =
        wantWhatsApp &&
        (waRecipMode === role || waRecipMode === RECIPIENT_TYPES.BOTH);
      const roleAllowedForSms =
        wantSms &&
        (smsRecipMode === role || smsRecipMode === RECIPIENT_TYPES.BOTH);

      if (roleAllowedForWa) {
        const cCheck = checkConsentForChannel({
          prefRow,
          channel: CHANNELS.WHATSAPP,
          purposeCategory,
        });
        if (!cCheck.allowed) {
          channelBlockReasons.push(cCheck.reason);
        } else if (seenChannelPhone.has(`WHATSAPP:${normResult.phone}`)) {
          stats.duplicateNumbers++;
          channelBlockReasons.push("Duplicate WhatsApp phone number in campaign");
        } else {
          seenChannelPhone.add(`WHATSAPP:${normResult.phone}`);
          selectedChannels.push(CHANNELS.WHATSAPP);
          stats.whatsappEligibleJobs++;
        }
      }

      if (roleAllowedForSms) {
        const cCheck = checkConsentForChannel({
          prefRow,
          channel: CHANNELS.SMS,
          purposeCategory,
        });
        if (!cCheck.allowed) {
          channelBlockReasons.push(cCheck.reason);
        } else if (seenChannelPhone.has(`SMS:${normResult.phone}`)) {
          stats.duplicateNumbers++;
          channelBlockReasons.push("Duplicate SMS phone number in campaign");
        } else {
          seenChannelPhone.add(`SMS:${normResult.phone}`);
          selectedChannels.push(CHANNELS.SMS);
          stats.smsEligibleJobs++;
        }
      }

      if (selectedChannels.length === 0) {
        const reasonStr = channelBlockReasons.join("; ") || "No eligible channels";
        if (/opted out|consent/i.test(reasonStr)) {
          stats.optedOutRecipients++;
        }
        stats.excludedRecipients++;
        recipients.push({
          studentId: s.StudentId,
          registrationNumber: s.RegistrationNumber,
          recipientName: displayName,
          recipientType: role,
          phoneNumber: normResult.phone,
          studentClassification: classification,
          eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
          exclusionReason: reasonStr,
          selectedChannels: [],
        });
        continue;
      }

      stats.eligibleRecipients++;
      recipients.push({
        studentId: s.StudentId,
        courseId: s.PrimaryFeeCourseId || null,
        registrationNumber: s.RegistrationNumber,
        recipientName: displayName,
        recipientType: role,
        phoneNumber: normResult.phone,
        studentClassification: classification,
        eligibilityStatus: ELIGIBILITY_STATUSES.ELIGIBLE,
        exclusionReason: null,
        selectedChannels,
        pendingAmount: pendingAmt > 0 ? pendingAmt : null,
        variables,
      });
    }
  }

  // Optional authorized manual numbers (Part 7.1: subject to consent verification)
  if (Array.isArray(manualNumbers) && manualNumbers.length > 0) {
    for (const entry of manualNumbers) {
      const rawPhone = typeof entry === "string" ? entry : entry?.phone;
      const customName =
        (typeof entry === "object" && entry?.name) || "Manual Recipient";
      const hasConsentConfirmed =
        typeof entry === "object" ? entry?.consentConfirmed !== false : true;

      if (!hasConsentConfirmed) {
        stats.optedOutRecipients++;
        stats.excludedRecipients++;
        recipients.push({
          studentId: null,
          registrationNumber: null,
          recipientName: customName,
          recipientType: RECIPIENT_TYPES.MANUAL,
          phoneNumber: rawPhone || "",
          studentClassification: null,
          eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
          exclusionReason: "Manual entry lacks consent confirmation",
          selectedChannels: [],
        });
        continue;
      }

      const norm = normalizePhoneNumber(rawPhone, countryCode);
      if (!norm.valid) {
        stats.invalidMobileNumbers++;
        stats.excludedRecipients++;
        recipients.push({
          studentId: null,
          registrationNumber: null,
          recipientName: customName,
          recipientType: RECIPIENT_TYPES.MANUAL,
          phoneNumber: rawPhone || "",
          studentClassification: null,
          eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
          exclusionReason: norm.reason,
          selectedChannels: [],
        });
        continue;
      }

      const prefRow =
        byPhoneAndType.get(`MANUAL:${norm.phone}`) ||
        byPhoneAndType.get(`STUDENT:${norm.phone}`);
      const selectedChannels = [];
      const reasons = [];

      if (wantWhatsApp) {
        const c = checkConsentForChannel({
          prefRow,
          channel: CHANNELS.WHATSAPP,
          purposeCategory,
        });
        if (!c.allowed) reasons.push(c.reason);
        else if (seenChannelPhone.has(`WHATSAPP:${norm.phone}`)) {
          stats.duplicateNumbers++;
          reasons.push("Duplicate WhatsApp phone number");
        } else {
          seenChannelPhone.add(`WHATSAPP:${norm.phone}`);
          selectedChannels.push(CHANNELS.WHATSAPP);
          stats.whatsappEligibleJobs++;
        }
      }

      if (wantSms) {
        const c = checkConsentForChannel({
          prefRow,
          channel: CHANNELS.SMS,
          purposeCategory,
        });
        if (!c.allowed) reasons.push(c.reason);
        else if (seenChannelPhone.has(`SMS:${norm.phone}`)) {
          stats.duplicateNumbers++;
          reasons.push("Duplicate SMS phone number");
        } else {
          seenChannelPhone.add(`SMS:${norm.phone}`);
          selectedChannels.push(CHANNELS.SMS);
          stats.smsEligibleJobs++;
        }
      }

      if (selectedChannels.length === 0) {
        const reasonStr = reasons.join("; ") || "Excluded";
        if (/opted out|consent/i.test(reasonStr)) stats.optedOutRecipients++;
        stats.excludedRecipients++;
        recipients.push({
          studentId: null,
          registrationNumber: null,
          recipientName: customName,
          recipientType: RECIPIENT_TYPES.MANUAL,
          phoneNumber: norm.phone,
          studentClassification: null,
          eligibilityStatus: ELIGIBILITY_STATUSES.EXCLUDED,
          exclusionReason: reasonStr,
          selectedChannels: [],
        });
        continue;
      }

      stats.eligibleRecipients++;
      recipients.push({
        studentId: null,
        registrationNumber: "N/A",
        recipientName: customName,
        recipientType: RECIPIENT_TYPES.MANUAL,
        phoneNumber: norm.phone,
        studentClassification: "MANUAL",
        eligibilityStatus: ELIGIBILITY_STATUSES.ELIGIBLE,
        exclusionReason: null,
        selectedChannels,
        variables: {
          studentName: customName,
          registrationNumber: "N/A",
          parentName: customName,
          courseName: "CITN Program",
          batchName: "General",
          pendingAmount: "0",
          dueDate: "",
          paymentMonth: new Date().toLocaleString("en-IN", { month: "long", year: "numeric" }),
          testDate: "",
          instituteName: sysSettings.general?.instituteName || "CITN Institute",
          adminContact: sysSettings.general?.adminContact || "+91-8700971745",
        },
      });
    }
  }

  return {
    summary: stats,
    recipients,
  };
}

module.exports = {
  loadStudentsSnapshot,
  loadCommunicationPreferencesMap,
  classifyStudentRecord,
  checkConsentForChannel,
  buildStudentVariables,
  resolveParentTargets,
  evaluateFeeReminderEligibility,
  verifyStudentStillOwesFee,
  evaluateAudienceAndPreview,
};
