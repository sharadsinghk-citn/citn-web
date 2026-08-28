/* eslint-disable */
// In-process fake of the mssql pool for E2E performance validation.
//
// The REAL Express app, routes, middleware, auth, serialization and
// compression all run unmodified — only pool.request().query() is
// simulated, at realistic data volumes.
//
// LATENCY MODEL (documented in docs/PERFORMANCE.md):
// approximates a warm local SQL Server on the same PC:
//   - indexed single-row lookups ............ 2 ms
//   - small per-student result sets ......... 3 ms
//   - aggregate over ~3k rows ............... 12 ms
//   - full student list w/ join+STRING_AGG .. 35 ms
//   - pending-fees aggregation join ......... 25 ms
//   - enrollments full scan ................. 15 ms (TOP 50: 5 ms)
//   - certificate page (indexed) ............ 4 ms (full list: 20 ms)

const bcrypt = require("bcrypt");

const N = {
  students: 3000,
  courses: 40,
  employees: 60,
  enrollments: 800,
  certificates: 800,
};

const PASSWORD = "test123";
const HASH = bcrypt.hashSync(PASSWORD, 10); // same cost as production hashes

/* ---------------- dataset ---------------- */

const students = Array.from({ length: N.students }, (_, k) => {
  const i = k + 1;
  return {
    StudentId: i,
    StudentFirstName: "Student" + i,
    StudentLastName: "Kumar",
    RegistrationNumber: `CITN/0${(i % 90) + 10}/${1000 + i}`,
    ContactNo: "98110" + String(10000 + i),
    EmailId: `student${i}@example.com`,
    FathersName: "Father " + i,
    MothersName: "Mother " + i,
    Gender: i % 2 ? "M" : "F",
    Dob: "2004-05-14",
    Address: "House 12, Example Road, Asola",
    City: "New Delhi",
    State: "Delhi",
    Country: "India",
    Pincode: "110074",
    HighestQualification: "12th",
    AdmissionYear: "2025",
    ProfileImage: null,
    CreatedOn: new Date(2025, i % 12, 1).toISOString(),
    Active: i % 10 === 0 ? 0 : 1,
  };
});

const courses = Array.from({ length: N.courses }, (_, k) => {
  const i = k + 1;
  return {
    CourseId: i,
    CourseName: "COURSE " + i,
    CourseFees: 8000 + i * 100,
    CourseDuration: "6 MONTHS",
    CourseDescription:
      "A practical, job-oriented course covering fundamentals through advanced topics with hands-on projects.",
    CoursePoster: `/images/courses/course_${i}.jpg`,
    OnWeb: i % 2,
    Active: 1,
  };
});

const employees = Array.from({ length: N.employees }, (_, k) => {
  const i = k + 1;
  return {
    EmployeeId: i,
    EmployeeName: "Employee " + i,
    EmployeeTypeId: i % 3 === 0 ? 2 : 1,
    Gender: i % 2 ? "M" : "F",
    ContactNo: "98110" + String(20000 + i),
    EmailId: `emp${i}@citn.in`,
    DOJ: new Date(2020, i % 12, 1).toISOString(),
    Active: 1,
  };
});

const enrollments = Array.from({ length: N.enrollments }, (_, k) => {
  const i = k + 1;
  return {
    EnrollmentId: i,
    CourseId: (i % N.courses) + 1,
    StudentName: "Applicant " + i,
    Phone: "98110" + String(10000 + i),
    Email: `applicant${i}@example.com`,
    Message:
      "I would like to join this course. Please contact me with details about upcoming batches.",
    Status: ["pending", "approved", "rejected"][i % 3],
    CreatedAt: new Date(Date.now() - i * 3600e3),
  };
});

const certificates = Array.from({ length: N.certificates }, (_, k) => {
  const i = k + 1;
  return {
    CertificateId: i,
    CertificateNumber: `CERT-2026-${String(i).padStart(6, "0")}`,
    StudentId: (i % N.students) + 1,
    CourseId: (i % N.courses) + 1,
    StudentName: `Student${(i % N.students) + 1} Kumar`,
    RegistrationNumber: `CITN/0${(i % 90) + 10}/${1000 + i}`,
    EmailId: `student${i}@example.com`,
    CourseName: "COURSE " + ((i % N.courses) + 1),
    CertificateType: ["basic", "diploma", "account"][i % 3],
    Grade: "A",
    DateOfJoining: "2025-01-10",
    CompletionDate: "2026-01-10",
    IssueDate: "2026-08-28",
    DocxFileName: `certificate_FAKE_${i}.docx`,
    PdfFileName: `certificate_FAKE_${i}.pdf`,
    Status: i % 25 === 0 ? "Revoked" : "Issued",
    GeneratedByUserId: 1,
    GeneratedByName: "admin",
    CreatedOn: new Date(Date.now() - i * 86400e3),
    UpdatedOn: null,
    Active: 1,
  };
});

const users = [
  { UserId: 1, UserName: "admin", UserTypeId: 1, Password: HASH, StudentId: null, EmployeeId: null, Active: 1 },
  { UserId: 2, UserName: "teacher1", UserTypeId: 2, Password: HASH, StudentId: null, EmployeeId: 3, Active: 1 },
  ...Array.from({ length: 100 }, (_, k) => ({
    UserId: 10 + k,
    UserName: "student" + (k + 1),
    UserTypeId: 3,
    Password: HASH,
    StudentId: k + 1,
    EmployeeId: null,
    Active: 1,
  })),
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Slow-backend simulation: FAKE_DB_SLOW_MS forces every query to take
// at least this long (used for the error/loading-state validation).
const SLOW_MS = Number(process.env.FAKE_DB_SLOW_MS || 0);

/* ---------------- query router ---------------- */

let queryLog = []; // { pattern, ms } for per-query diagnostics
function getQueryLog() { return queryLog; }
function resetQueryLog() { queryLog = []; }

function makeRequest() {
  const inputs = {};
  return {
    input(name, _typeOrValue, maybeValue) {
      inputs[name] = maybeValue !== undefined ? maybeValue : _typeOrValue;
      return this;
    },
    async query(q) {
      const sql = q.replace(/\s+/g, " ").trim();
      const t0 = process.hrtime.bigint();
      const done = async (pattern, latencyMs, recordset, extra) => {
        await sleep(Math.max(latencyMs, SLOW_MS));
        queryLog.push({ pattern, ms: Number(process.hrtime.bigint() - t0) / 1e6 });
        return { recordset, rowsAffected: [recordset.length], ...extra };
      };

      /* ----- schema-ensure calls at startup ----- */
      if (sql.includes("INFORMATION_SCHEMA.TABLES") || sql.includes("INFORMATION_SCHEMA.COLUMNS"))
        return done("schema-check", 1, [{ ok: 1 }]);
      if (sql.includes("FROM sys.indexes")) return done("index-check", 1, [{ ok: 1 }]);
      if (/^(CREATE|ALTER)\s/i.test(sql)) return done("ddl", 1, []);
      if (sql.includes("COUNT(*) AS c FROM dbo.Cms")) return done("cms-seed-check", 1, [{ c: 1 }]);
      if (sql.includes("FROM dbo.Cms")) return done("cms-generic", 2, []);

      /* ----- login ----- */
      if (sql.includes("FROM dbo.UserDetail WHERE UserName = @UserName")) {
        const u = users.find((x) => x.UserName === inputs.UserName && x.Active === 1);
        return done("login-user-lookup", 2, u ? [{ ...u }] : []);
      }

      /* ----- admin dashboard stats batch ----- */
      if (sql.includes("SUM(CASE WHEN Active=1 THEN 1 ELSE 0 END) as active") && sql.includes("FROM StudentRegistration")) {
        const act = students.filter((s) => s.Active === 1).length;
        return done("stats-students", 12, [{ total: students.length, active: act, inactive: students.length - act }]);
      }
      if (sql.includes("SUM(CASE WHEN OnWeb=1")) {
        return done("stats-courses", 3, [{ total: courses.length, active: 38, onWeb: 20 }]);
      }
      if (sql.includes("COUNT(*) as total") && sql.includes("FROM EmployeeRegistration")) {
        return done("stats-teachers", 3, [{ total: employees.filter((e) => e.EmployeeTypeId === 2).length }]);
      }
      if (sql.includes("SUM(CASE WHEN Status='pending'")) {
        return done("stats-enrollments", 8, [{ total: enrollments.length, pending: 267, approved: 267, rejected: 266 }]);
      }
      if (sql.includes("AS lifetime")) {
        return done("stats-earnings", 12, [{ lifetime: 21500000, currentMonth: 240000, currentYear: 2100000 }]);
      }
      if (sql.includes("NOT IN (SELECT StudentId FROM dbo.StudentCourseMap") && sql.includes("COUNT(*)")) {
        return done("stats-students-no-course", 10, [{ count: 120 }]);
      }
      if (sql.includes("NOT IN (SELECT EmployeeId FROM dbo.FacultyCourseMap") && sql.includes("COUNT(*)")) {
        return done("stats-teachers-no-course", 4, [{ count: 4 }]);
      }
      if (sql.includes("FROM dbo.StudentCertificate") && sql.includes("SUM(CASE WHEN CAST(CreatedOn AS DATE)")) {
        const rows = certificates.filter((c) => c.Active === 1);
        return done("stats-certificates", 6, [{
          total: rows.length, today: 1, thisMonth: 30, thisYear: rows.length,
          issued: rows.filter((c) => c.Status === "Issued").length,
          revoked: rows.filter((c) => c.Status === "Revoked").length,
        }]);
      }
      if (sql.includes("GROUP BY CertificateType")) {
        const map = {};
        certificates.forEach((c) => { map[c.CertificateType] = (map[c.CertificateType] || 0) + 1; });
        return done("stats-cert-bytype", 5, Object.entries(map).map(([type, count]) => ({ type, count })));
      }

      /* ----- legacy no-course full lists ----- */
      if (sql.includes("NOT IN (SELECT StudentId FROM dbo.StudentCourseMap")) {
        return done("students-no-course-rows", 15, students.slice(0, 120).map((s) => ({
          StudentId: s.StudentId, StudentFirstName: s.StudentFirstName,
          StudentLastName: s.StudentLastName, RegistrationNumber: s.RegistrationNumber, Gender: s.Gender,
        })));
      }
      if (sql.includes("NOT IN (SELECT EmployeeId FROM dbo.FacultyCourseMap")) {
        return done("faculty-no-course-rows", 5, employees.slice(0, 4).map((e) => ({
          EmployeeId: e.EmployeeId, EmployeeName: e.EmployeeName, DOJ: e.DOJ, Gender: e.Gender,
        })));
      }

      /* ----- admin students list (join + STRING_AGG over 3k rows) ----- */
      if (sql.includes("STRING_AGG")) {
        return done("admin-students-list", 35, students.map((s) => ({
          StudentId: s.StudentId, StudentFirstName: s.StudentFirstName, StudentLastName: s.StudentLastName,
          RegistrationNumber: s.RegistrationNumber, ContactNo: s.ContactNo, Active: s.Active,
          CourseNames: "COURSE " + ((s.StudentId % N.courses) + 1),
        })));
      }

      /* ----- courses ----- */
      if (sql === "SELECT * FROM dbo.MasterCourse") return done("courses-list", 3, courses.map((c) => ({ ...c })));

      /* ----- employees list ----- */
      if (sql.includes("FROM dbo.EmployeeRegistration") || sql.includes("FROM EmployeeRegistration")) {
        return done("employees-list", 5, employees.map((e) => ({ ...e })));
      }

      /* ----- enrollments ----- */
      if (sql.includes("FROM CourseEnrollments ORDER BY CreatedAt DESC")) {
        const topMatch = sql.match(/SELECT TOP (\d+)/i);
        const rows = topMatch ? enrollments.slice(0, parseInt(topMatch[1], 10)) : enrollments;
        return done(topMatch ? "enrollments-top" : "enrollments-full", topMatch ? 5 : 15, rows.map((r) => ({ ...r })));
      }

      /* ----- pending fees aggregation ----- */
      if (sql.includes("HAVING") && sql.includes("PendingAmount")) {
        return done("fees-pending-agg", 25, students.slice(0, 400).map((s, i) => ({
          StudentId: s.StudentId,
          StudentName: s.StudentFirstName + " " + s.StudentLastName,
          CourseName: "COURSE " + ((i % N.courses) + 1),
          TotalFee: 12000, PaidAmount: 8000, PendingAmount: 4000,
        })));
      }

      /* ----- certificate generation flow ----- */
      if (sql.includes("FROM StudentRegistration s") && sql.includes("mc.CourseName")) {
        const s = students.find((x) => x.StudentId == inputs.studentId);
        const c = courses.find((x) => x.CourseId == inputs.courseId);
        return done("cert-gen-student-course", 3, s && c ? [{
          name: s.StudentFirstName + " " + s.StudentLastName,
          FathersName: s.FathersName,
          RegistrationNumber: s.RegistrationNumber,
          EmailId: s.EmailId,
          CourseName: c.CourseName,
          CourseDuration: c.CourseDuration,
        }] : []);
      }
      if (sql.includes("SELECT TOP 1 * FROM dbo.StudentCertificate") && sql.includes("CertificateType = @type")) {
        const rows = certificates
          .filter((c) => c.StudentId == inputs.studentId && c.CourseId == inputs.courseId &&
            c.CertificateType === inputs.type && c.Active === 1)
          .sort((a, b) => b.CreatedOn - a.CreatedOn);
        return done("cert-dup-check", 2, rows.slice(0, 1).map((r) => ({ ...r })));
      }
      if (sql.includes("MAX(TRY_CAST(RIGHT(CertificateNumber, 6) AS INT))")) {
        const prefix = String(inputs.prefix).replace("%", "");
        const seqs = certificates
          .filter((c) => c.CertificateNumber.startsWith(prefix))
          .map((c) => parseInt(c.CertificateNumber.slice(-6), 10));
        return done("cert-max-seq", 3, [{ maxSeq: seqs.length ? Math.max(...seqs) : null }]);
      }
      if (sql.startsWith("INSERT INTO dbo.StudentCertificate")) {
        if (certificates.some((c) => c.CertificateNumber === inputs.certificateNumber) ||
            certificates.some((c) => c.StudentId == inputs.studentId && c.CourseId == inputs.courseId &&
              c.CertificateType === inputs.type && c.Active === 1)) {
          const err = new Error("duplicate");
          err.number = 2601;
          throw err;
        }
        const row = {
          CertificateId: certificates.length + 1,
          CertificateNumber: inputs.certificateNumber,
          StudentId: Number(inputs.studentId),
          CourseId: Number(inputs.courseId),
          StudentName: inputs.studentName,
          RegistrationNumber: inputs.registrationNumber,
          EmailId: inputs.emailId,
          CourseName: inputs.courseName,
          CertificateType: inputs.type,
          Grade: inputs.grade,
          DateOfJoining: inputs.dateOfJoining,
          CompletionDate: inputs.completionDate,
          IssueDate: inputs.issueDate,
          DocxFileName: inputs.docx,
          PdfFileName: inputs.pdf,
          Status: "Issued",
          GeneratedByUserId: inputs.generatedByUserId,
          GeneratedByName: inputs.generatedByName,
          CreatedOn: new Date(),
          UpdatedOn: null,
          Active: 1,
        };
        certificates.push(row);
        return done("cert-insert", 4, [{ ...row }]);
      }
      if (sql.includes("SET DocxFileName = @docx")) {
        const row = certificates.find((c) => c.CertificateId == inputs.id);
        if (row) { row.DocxFileName = inputs.docx; row.PdfFileName = inputs.pdf; }
        return done("cert-update-files", 2, []);
      }
      if (sql.includes("SET Status = @status")) {
        const row = certificates.find((c) => c.CertificateId == inputs.id);
        if (row) { row.Status = inputs.status; row.UpdatedOn = new Date(); }
        return done("cert-update-status", 2, row ? [{ ...row }] : []);
      }

      /* ----- certificates ----- */
      if (sql.includes("FROM dbo.StudentCertificate c")) {
        let rows = certificates.filter((c) => c.Active === 1);
        if (inputs.search !== undefined) {
          const s = String(inputs.search).replace(/%/g, "").toLowerCase();
          rows = rows.filter((c) =>
            [c.StudentName, c.RegistrationNumber, c.CertificateNumber, c.CourseName]
              .some((v) => String(v).toLowerCase().includes(s)));
        }
        if (inputs.type !== undefined) rows = rows.filter((c) => c.CertificateType === inputs.type);
        if (inputs.status !== undefined) rows = rows.filter((c) => c.Status === inputs.status);
        rows = [...rows].sort((a, b) => b.CreatedOn - a.CreatedOn);
        const pageMatch = sql.match(/OFFSET (\d+) ROWS FETCH NEXT (\d+) ROWS ONLY/);
        if (pageMatch) {
          const off = +pageMatch[1], n = +pageMatch[2], total = rows.length;
          return done("cert-list-page", 4, rows.slice(off, off + n).map((r) => ({ ...r, TotalCount: total })));
        }
        return done("cert-list-full", 20, rows.map((r) => ({ ...r })));
      }
      if (sql.includes("WHERE CertificateId = @id AND Active = 1")) {
        const row = certificates.find((c) => c.CertificateId == inputs.id && c.Active === 1);
        return done("cert-by-id", 2, row ? [{ ...row }] : []);
      }
      if (sql.includes("WHERE StudentId = @studentId AND Active = 1") && sql.includes("StudentCertificate")) {
        const rows = certificates.filter((c) => c.StudentId == inputs.studentId && c.Active === 1);
        return done("cert-my", 3, rows.map((r) => ({ ...r })));
      }
      if (sql.includes("UPPER(CertificateNumber) = @certificateNumber")) {
        const row = certificates.find((c) => c.CertificateNumber.toUpperCase() === inputs.certificateNumber && c.Active === 1);
        return done("cert-verify", 2, row ? [{ ...row }] : []);
      }

      /* ----- student self endpoints ----- */
      if (sql.includes("SELECT * FROM dbo.StudentRegistration WHERE StudentId = @id AND Active = 1") ||
          sql.includes("SELECT * FROM dbo.StudentRegistration WHERE StudentId=@id")) {
        const row = students.find((s) => s.StudentId == inputs.id && s.Active === 1);
        return done("student-profile", 2, row ? [{ ...row }] : []);
      }
      if (sql.includes("SELECT ProfileImage FROM dbo.StudentRegistration")) {
        const row = students.find((s) => s.StudentId == inputs.id);
        return done("student-photo-lookup", 2, row ? [{ ProfileImage: row.ProfileImage }] : []);
      }
      if (sql.includes("INNER JOIN dbo.StudentCourseMap scm") && (inputs.id !== undefined)) {
        return done("student-courses", 3, courses.slice(0, 2).map((c) => ({
          CourseId: c.CourseId, CourseName: c.CourseName, CourseDuration: c.CourseDuration,
          CourseFees: c.CourseFees, CourseDescription: c.CourseDescription,
        })));
      }
      if (sql.includes("FROM dbo.StudentMarksDetail smd")) {
        return done("student-marks", 3, Array.from({ length: 4 }, (_, i) => ({
          MarksId: i + 1, StudentId: inputs.id, CourseId: 1, ExamId: i + 1,
          CourseName: "COURSE 1", ExamName: "EXAM " + (i + 1),
          TheoryObtainMarks: 70, PracticaObtainMarks: 20, AssignmentObtainMarks: 8, VivaObtainMarks: 9,
          TheoryMaxMarks: 100, PracticalMaxMarks: 25, AssignmentMaxMarks: 10, VivaMaxMarks: 10,
          MaximumMarks: 145, Percentage: 74, Grade: "A", ExamDate: "2026-03-01", CheckedBy: "T",
        })));
      }
      if (sql.includes("FROM dbo.StudentCourseFees scf") && sql.includes("ORDER BY scf.InstallmentNo")) {
        return done("student-fee-history", 3, Array.from({ length: 5 }, (_, i) => ({
          StudentCourseFeesId: i + 1, CourseId: 1, CourseFees: 2000, Discount: 0,
          ModeofPayment: "Cash", ChequeNo: null, RecievedBy: "admin",
          ReceivedDate: new Date(2026, i, 5).toISOString(), InstallmentNo: i + 1,
          CourseName: "COURSE 1", CourseDuration: "6 MONTHS",
        })));
      }
      if (sql.includes("SUM(CourseFees) as TotalPaid")) {
        return done("fee-summary-paid", 3, [{ StudentId: inputs.id, TotalPaid: 10000, LastPaymentDate: new Date().toISOString() }]);
      }
      if (sql.includes("SUM(TotalFee) as total FROM dbo.StudentCourse")) {
        return done("fee-summary-total", 3, [{ total: 12000 }]);
      }
      if (sql.includes("FROM dbo.StudentAttendance sa")) {
        return done("student-attendance", 3, Array.from({ length: 30 }, (_, i) => ({
          AttendanceId: i + 1, AttendanceDate: new Date(2026, 6, i + 1).toISOString(),
          CourseId: 1, CourseName: "COURSE 1", Checked: 1, CheckInTime: "10:00", CheckOutTime: "13:00",
        })));
      }

      /* ----- teacher endpoints ----- */
      if (sql.includes("SELECT CourseId FROM dbo.FacultyCourseMap") && sql.includes("SELECT mc.CourseId, mc.CourseName FROM dbo.MasterCourse")) {
        return done("teacher-courses", 3, courses.slice(0, 2).map((c) => ({ CourseId: c.CourseId, CourseName: c.CourseName })));
      }
      if (sql.includes("FROM dbo.CourseResources cr")) {
        return done("teacher-resources", 3, Array.from({ length: 5 }, (_, i) => ({
          ResourceId: i + 1, CourseId: 1, ResourceFile: `res_${i}.pdf`,
          UploadedOn: new Date().toISOString(), CourseName: "COURSE 1",
        })));
      }
      if (sql.includes("WHERE fcm.EmployeeId = @tid")) {
        return done("teacher-students", 5, students.slice(0, 40).map((s) => ({
          StudentId: s.StudentId, StudentFirstName: s.StudentFirstName, StudentLastName: s.StudentLastName,
          RegistrationNumber: s.RegistrationNumber, AssignedOn: new Date().toISOString(), Active: 1,
        })));
      }

      /* ----- generic safe fallback ----- */
      return done("UNMATCHED: " + sql.slice(0, 90), 2, []);
    },
  };
}

const fakePool = { request: makeRequest, on: () => {} };

module.exports = {
  connectDB: async () => fakePool,
  config: {},
  getQueryLog,
  resetQueryLog,
  DATASET: N,
  PASSWORD,
};
