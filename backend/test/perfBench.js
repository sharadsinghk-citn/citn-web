/* eslint-disable */
// Payload & timing benchmark for the dashboard-critical endpoints.
// Simulates realistic data volumes (mock DB, real controller code paths
// where practical) and measures raw vs gzip payload sizes.
//
// Usage: node test/perfBench.js [before|after]

const zlib = require("zlib");

const N_STUDENTS = 3000;
const N_ENROLLMENTS = 800;
const N_PENDING = 400;
const N_CERTS = 800;
const N_COURSES = 40;
const N_EMPLOYEES = 60;

// ---------- representative row shapes (taken from actual SELECT lists) ----------
function studentRow(i) {
  return {
    StudentId: i,
    StudentFirstName: "Student" + i,
    StudentLastName: "Kumar",
    RegistrationNumber: `CITN/0${(i % 90) + 10}/${1000 + i}`,
    ContactNo: "98110" + String(10000 + i),
    Active: i % 10 === 0 ? 0 : 1,
    CourseNames: "DIPLOMA IN COMPUTER APPLICATION, TALLY PRIME",
  };
}
function enrollmentRow(i) {
  return {
    EnrollmentId: i,
    CourseId: (i % N_COURSES) + 1,
    StudentName: "Applicant " + i,
    Phone: "98110" + String(10000 + i),
    Email: `applicant${i}@example.com`,
    Message: "I would like to join this course. Please contact me with details about batches.",
    Status: ["pending", "approved", "rejected"][i % 3],
    CreatedAt: new Date(Date.now() - i * 3600e3).toISOString(),
  };
}
function pendingFeeRow(i) {
  return {
    StudentCourseId: i,
    StudentId: i,
    StudentName: "Student" + i + " Kumar",
    CourseName: "DIPLOMA IN COMPUTER APPLICATION",
    TotalFee: 12000,
    PaidTillNow: 8000,
    PendingAmount: 4000,
    LastPaymentDate: new Date().toISOString(),
  };
}
function courseRow(i) {
  return {
    CourseId: i,
    CourseName: "COURSE " + i,
    CourseFees: 8000 + i * 100,
    CourseDuration: "6 MONTHS",
    CourseDescription: "A practical, job-oriented course covering fundamentals through advanced topics with hands-on projects.",
    CoursePoster: `/images/courses/course_${i}.jpg`,
    OnWeb: 1,
    Active: 1,
  };
}
function employeeRow(i) {
  return {
    EmployeeId: i,
    EmployeeName: "Employee " + i,
    EmployeeTypeId: i % 3 === 0 ? 2 : 1,
    Gender: i % 2 ? "M" : "F",
    ContactNo: "98110" + String(20000 + i),
    EmailId: `emp${i}@citn.in`,
    DOJ: new Date(2020, i % 12, 1).toISOString(),
    Active: 1,
    Designation: "Faculty",
    Address: "123 Example Street, New Delhi",
  };
}
function certRow(i) {
  return {
    CertificateId: i,
    CertificateNumber: `CERT-2026-${String(i).padStart(6, "0")}`,
    StudentId: (i % N_STUDENTS) + 1,
    CourseId: (i % N_COURSES) + 1,
    StudentName: "Student" + i + " Kumar",
    RegistrationNumber: `CITN/0${(i % 90) + 10}/${1000 + i}`,
    EmailId: `student${i}@example.com`,
    CourseName: "DIPLOMA IN COMPUTER APPLICATION",
    CertificateType: ["basic", "diploma", "account"][i % 3],
    Grade: "A",
    DateOfJoining: "2025-01-10",
    CompletionDate: "2026-01-10",
    IssueDate: "2026-08-28",
    Status: i % 25 === 0 ? "Revoked" : "Issued",
    GeneratedByName: "admin",
    CreatedOn: new Date(Date.now() - i * 86400e3).toISOString(),
    UpdatedOn: null,
    HasPdf: true,
    HasDocx: true,
    PdfUrl: `http://localhost:5000/certificates/certificate_CITN_${i}.pdf`,
    DocxUrl: `http://localhost:5000/certificates/certificate_CITN_${i}.docx`,
  };
}

const statsPayload = {
  students: { total: N_STUDENTS, active: 2700, inactive: 300 },
  courses: { total: N_COURSES, active: 38, onWeb: 25 },
  teachers: 20,
  enrollments: { total: N_ENROLLMENTS, pending: 260, approved: 270, rejected: 270 },
  earnings: { lifetime: 21500000, currentMonth: 240000, currentYear: 2100000 },
  certificates: { total: N_CERTS, today: 3, thisMonth: 45, revoked: 32 },
  studentsWithoutCourse: 120,
  teachersWithoutCourse: 4,
};

function measure(name, payload) {
  const raw = Buffer.from(JSON.stringify(payload));
  const gz = zlib.gzipSync(raw, { level: 6 });
  return { name, rawKB: raw.length / 1024, gzKB: gz.length / 1024 };
}

const mode = process.argv[2] || "before";

let rows;
if (mode === "before") {
  // Current admin dashboard: 8 requests
  rows = [
    measure("GET /api/admin/dashboard/stats", statsPayload),
    measure("GET /api/admin/students (full)", Array.from({ length: N_STUDENTS }, (_, i) => studentRow(i))),
    measure("GET /api/admin/courses", Array.from({ length: N_COURSES }, (_, i) => courseRow(i))),
    measure("GET /api/admin/employees (full)", Array.from({ length: N_EMPLOYEES }, (_, i) => employeeRow(i))),
    measure("GET /api/enrollments (full)", Array.from({ length: N_ENROLLMENTS }, (_, i) => enrollmentRow(i))),
    measure("GET /api/fees/pending", Array.from({ length: N_PENDING }, (_, i) => pendingFeeRow(i))),
    measure("GET /api/admin/students/no-course (full rows)", {
      count: 120,
      students: Array.from({ length: 120 }, (_, i) => studentRow(i)),
    }),
    measure("GET /api/admin/faculty/no-course (full rows)", {
      count: 4,
      faculty: Array.from({ length: 4 }, (_, i) => employeeRow(i)),
    }),
  ];
  rows.push(measure("GET /api/admin/certificate/list (all rows)", Array.from({ length: N_CERTS }, (_, i) => certRow(i))));
} else {
  // Optimized admin dashboard: 5 requests
  rows = [
    measure("GET /api/admin/dashboard/stats (now incl. no-course counts)", statsPayload),
    measure("GET /api/admin/students (full)", Array.from({ length: N_STUDENTS }, (_, i) => studentRow(i))),
    measure("GET /api/admin/courses", Array.from({ length: N_COURSES }, (_, i) => courseRow(i))),
    measure("GET /api/enrollments?limit=50", Array.from({ length: 50 }, (_, i) => enrollmentRow(i))),
    measure("GET /api/fees/pending", Array.from({ length: N_PENDING }, (_, i) => pendingFeeRow(i))),
  ];
  rows.push(
    measure("GET /api/admin/certificate/list?page=1&pageSize=20", {
      items: Array.from({ length: 20 }, (_, i) => certRow(i)),
      total: N_CERTS,
      page: 1,
      pageSize: 20,
    })
  );
}

console.log(`\n=== ${mode.toUpperCase()} — simulated volumes: ${N_STUDENTS} students, ${N_ENROLLMENTS} enrollments, ${N_CERTS} certificates ===\n`);
let dashRaw = 0, dashGz = 0;
for (const r of rows) {
  const isDash = !r.name.includes("certificate");
  if (isDash) { dashRaw += r.rawKB; dashGz += r.gzKB; }
  console.log(
    r.name.padEnd(58),
    ("raw " + r.rawKB.toFixed(1) + " KB").padStart(14),
    ("gzip " + r.gzKB.toFixed(1) + " KB").padStart(15)
  );
}
const dashCount = rows.length - 1;
console.log("\nADMIN DASHBOARD TOTAL (" + dashCount + " requests):",
  "raw", dashRaw.toFixed(1), "KB |", "gzip", dashGz.toFixed(1), "KB");
