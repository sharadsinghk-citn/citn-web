/* eslint-disable */
// Smoke test verifying Admin & Teacher parity for student marks + faculty permissions.
//
// Tests:
//  1. Admin (with EmployeeId = null) can list courses, students, exams, upload marks,
//     read existing marks, update marks, list all marks, and delete marks via both
//     /api/teacher/* and /api/admin/* routes.
//  2. Admin can upload/list/delete course resources & assignments without needing
//     a FacultyCourseMap row.
//  3. Assigned Teacher continues to work identically for their assigned courses,
//     and is blocked (403) from unassigned courses.
//  4. Student is blocked (403) from marks mutation endpoints.

process.env.JWT_SECRET = "admin-marks-smoke-secret";

const path = require("path");
const fs = require("fs");
const express = require("express");
const jwt = require("jsonwebtoken");

// In-memory state
const state = {
  marks: [],
  nextMarksId: 1,
  resources: [],
  nextResourceId: 1,
  assignments: [],
  nextAssignmentId: 1,
  students: [
    { StudentId: 101, StudentFirstName: "Aarav", StudentLastName: "Verma", RegistrationNumber: "CITN/01/101", Active: 1 },
    { StudentId: 102, StudentFirstName: "Priya", StudentLastName: "Singh", RegistrationNumber: "CITN/01/102", Active: 1 },
  ],
  courses: [
    { CourseId: 1, CourseName: "ADCA", Active: 1 },
    { CourseId: 2, CourseName: "Tally Prime", Active: 1 }, // unassigned to teacher 10
  ],
  facultyMap: [
    { EmployeeId: 10, CourseId: 1, Active: 1 },
  ],
  studentCourseMap: [
    { StudentId: 101, CourseId: 1, Active: 1, AssignedOn: "2026-01-10" },
    { StudentId: 102, CourseId: 2, Active: 1, AssignedOn: "2026-02-15" },
  ],
  employees: [
    { EmployeeId: 10, EmployeeName: "Prof. Sharma", EmployeeTypeId: 2, Active: 1 },
  ],
  exams: [
    { ExamId: 11, CourseId: 1, ExamName: "Final Exam", TheoryMaxMarks: 50, PracticalMaxMarks: 30, AssignmentMaxMarks: 10, VivaMaxMarks: 10 },
    { ExamId: 12, CourseId: 2, ExamName: "Term Assessment", TheoryMaxMarks: 60, PracticalMaxMarks: 40, AssignmentMaxMarks: 0, VivaMaxMarks: 0 },
  ],
  grades: [
    { GradeName: "A+", GradeFrom: 85, GradeTo: 100, CourseId: null },
    { GradeName: "A", GradeFrom: 70, GradeTo: 84, CourseId: null },
    { GradeName: "B", GradeFrom: 50, GradeTo: 69, CourseId: null },
    { GradeName: "C", GradeFrom: 0, GradeTo: 49, CourseId: null },
  ],
};

const createdFiles = [];

function makeRequest() {
  const inputs = {};
  return {
    input(name, _typeOrVal, maybeVal) {
      inputs[name] = maybeVal !== undefined ? maybeVal : _typeOrVal;
      return this;
    },
    async query(q) {
      const sql = q.replace(/\s+/g, " ").trim();

      // Employee lookup
      if (sql.includes("FROM dbo.EmployeeRegistration WHERE EmployeeId = @eid") ||
          sql.includes("FROM dbo.EmployeeRegistration WHERE EmployeeId = @id")) {
        const id = inputs.eid ?? inputs.id;
        const emp = state.employees.find((e) => e.EmployeeId == id);
        return { recordset: emp ? [{ ...emp }] : [] };
      }

      // FacultyCourseMap check
      if (sql.includes("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId")) {
        const hit = state.facultyMap.some(
          (m) => m.EmployeeId == inputs.tid && m.CourseId == inputs.cid && m.Active === 1
        );
        return { recordset: hit ? [{ ok: 1 }] : [] };
      }

      // Exams by course
      if (sql.includes("FROM dbo.MasterExam WHERE CourseId = @cid")) {
        const rows = state.exams.filter((e) => e.CourseId == inputs.cid);
        return { recordset: rows };
      }

      // Exam by ExamId
      if (sql.includes("FROM dbo.MasterExam WHERE ExamId = @ExamId")) {
        const row = state.exams.find((e) => e.ExamId == inputs.ExamId);
        return { recordset: row ? [{ ...row }] : [] };
      }

      // Grade lookup
      if (sql.includes("FROM dbo.MasterGrade")) {
        const perc = Number(inputs.Perc);
        const match = state.grades
          .filter((g) => (g.CourseId == null || g.CourseId == inputs.CourseId) && perc >= g.GradeFrom && perc <= g.GradeTo)
          .sort((a, b) => b.GradeFrom - a.GradeFrom)[0];
        return { recordset: match ? [{ GradeName: match.GradeName }] : [] };
      }

      // Upsert marks
      if (sql.includes("IF EXISTS ( SELECT 1 FROM dbo.StudentMarksDetail")) {
        const existing = state.marks.find(
          (m) =>
            m.StudentId == inputs.StudentId &&
            m.CourseId == inputs.CourseId &&
            m.ExamId == inputs.ExamId
        );
        if (existing) {
          Object.assign(existing, {
            TheoryObtainMarks: inputs.Theory,
            PracticaObtainMarks: inputs.Practical,
            AssignmentObtainMarks: inputs.Assignment,
            VivaObtainMarks: inputs.Viva,
            TheoryMaxMarks: inputs.TheoryMax,
            PracticalMaxMarks: inputs.PracticalMax,
            AssignmentMaxMarks: inputs.AssignmentMax,
            VivaMaxMarks: inputs.VivaMax,
            MaximumMarks: inputs.MaxTotal,
            Percentage: inputs.Percentage,
            Grade: inputs.Grade,
            CheckedBy: inputs.CheckedBy,
            UpdatedBy: inputs.TeacherId,
            ExamDate: new Date().toISOString(),
          });
        } else {
          state.marks.push({
            MarksId: state.nextMarksId++,
            StudentId: Number(inputs.StudentId),
            CourseId: Number(inputs.CourseId),
            ExamId: Number(inputs.ExamId),
            TheoryObtainMarks: inputs.Theory,
            PracticaObtainMarks: inputs.Practical,
            AssignmentObtainMarks: inputs.Assignment,
            VivaObtainMarks: inputs.Viva,
            TheoryMaxMarks: inputs.TheoryMax,
            PracticalMaxMarks: inputs.PracticalMax,
            AssignmentMaxMarks: inputs.AssignmentMax,
            VivaMaxMarks: inputs.VivaMax,
            MaximumMarks: inputs.MaxTotal,
            Percentage: inputs.Percentage,
            Grade: inputs.Grade,
            CheckedBy: inputs.CheckedBy,
            CreatedBy: inputs.TeacherId,
            ExamDate: new Date().toISOString(),
            CreatedOn: new Date().toISOString(),
            Active: 1,
          });
        }
        return { recordset: [] };
      }

      // Get single student marks
      if (sql.includes("FROM dbo.StudentMarksDetail WHERE StudentId = @StudentId AND CourseId = @CourseId AND ExamId = @ExamId")) {
        const row = state.marks.find(
          (m) =>
            m.StudentId == inputs.StudentId &&
            m.CourseId == inputs.CourseId &&
            m.ExamId == inputs.ExamId
        );
        return { recordset: row ? [{ ...row }] : [] };
      }

      // Get all marks (admin vs teacher)
      if (sql.includes("FROM dbo.StudentMarksDetail smd")) {
        let rows = state.marks.map((m) => {
          const s = state.students.find((x) => x.StudentId == m.StudentId) || {};
          const c = state.courses.find((x) => x.CourseId == m.CourseId) || {};
          const e = state.exams.find((x) => x.ExamId == m.ExamId) || {};
          return {
            ...m,
            StudentName: `${s.StudentFirstName || ""} ${s.StudentLastName || ""}`.trim(),
            RegistrationNumber: s.RegistrationNumber,
            CourseName: c.CourseName,
            ExamName: e.ExamName,
            Percentage: Number(m.Percentage),
          };
        });
        if (sql.includes("JOIN dbo.FacultyCourseMap fcm")) {
          const allowedCourses = state.facultyMap
            .filter((f) => f.EmployeeId == inputs.tid && f.Active === 1)
            .map((f) => f.CourseId);
          rows = rows.filter((r) => allowedCourses.includes(r.CourseId));
        }
        return { recordset: rows };
      }

      // Delete marks lookup + delete
      if (sql.includes("SELECT MarksId, CourseId FROM dbo.StudentMarksDetail WHERE MarksId = @id")) {
        const row = state.marks.find((m) => m.MarksId == inputs.id);
        return { recordset: row ? [{ ...row }] : [] };
      }
      if (sql.includes("DELETE FROM dbo.StudentMarksDetail WHERE MarksId = @id")) {
        const idx = state.marks.findIndex((m) => m.MarksId == inputs.id);
        if (idx >= 0) state.marks.splice(idx, 1);
        return { recordset: [], rowsAffected: [idx >= 0 ? 1 : 0] };
      }

      // Assigned courses (admin vs teacher)
      if (sql.includes("SELECT mc.CourseId, mc.CourseName FROM dbo.MasterCourse mc")) {
        if (sql.includes("FacultyCourseMap")) {
          const allowed = state.facultyMap
            .filter((f) => f.EmployeeId == inputs.id && f.Active === 1)
            .map((f) => f.CourseId);
          return { recordset: state.courses.filter((c) => allowed.includes(c.CourseId)) };
        }
        return { recordset: state.courses.filter((c) => c.Active === 1) };
      }

      // Enrolled students (admin vs teacher)
      if (sql.includes("FROM dbo.StudentRegistration s")) {
        if (sql.includes("FacultyCourseMap")) {
          const allowed = state.facultyMap
            .filter((f) => f.EmployeeId == inputs.tid && f.Active === 1)
            .map((f) => f.CourseId);
          const studentIds = state.studentCourseMap
            .filter((m) => allowed.includes(m.CourseId) && m.Active === 1)
            .map((m) => m.StudentId);
          return { recordset: state.students.filter((s) => studentIds.includes(s.StudentId)) };
        }
        return { recordset: state.students.filter((s) => s.Active === 1) };
      }

      // Resources insert/select/delete
      if (sql.startsWith("INSERT INTO dbo.CourseResources")) {
        createdFiles.push(path.join(__dirname, "../src/uploads/course-resources", inputs.file));
        state.resources.push({
          ResourceId: state.nextResourceId++,
          CourseId: Number(inputs.cid),
          ResourceFile: inputs.file,
          UploadedOn: new Date().toISOString(),
          Active: 1,
        });
        return { recordset: [] };
      }
      if (sql.includes("SELECT ResourceFile FROM dbo.CourseResources WHERE ResourceId=@id")) {
        const r = state.resources.find((x) => x.ResourceId == inputs.id);
        return { recordset: r ? [{ ResourceFile: r.ResourceFile }] : [] };
      }
      if (sql.includes("DELETE FROM dbo.CourseResources WHERE ResourceId=@id")) {
        const idx = state.resources.findIndex((x) => x.ResourceId == inputs.id);
        if (idx >= 0) state.resources.splice(idx, 1);
        return { recordset: [] };
      }
      if (sql.includes("FROM dbo.CourseResources cr")) {
        return {
          recordset: state.resources
            .filter((r) => r.Active === 1)
            .map((r) => ({
              ...r,
              CourseName: (state.courses.find((c) => c.CourseId == r.CourseId) || {}).CourseName,
            })),
        };
      }

      // Assignments insert/select/delete
      if (sql.startsWith("INSERT INTO dbo.CourseAssignments")) {
        createdFiles.push(path.join(__dirname, "../src/uploads/assignments", inputs.file));
        state.assignments.push({
          AssignmentId: state.nextAssignmentId++,
          CourseId: Number(inputs.cid),
          AssignmentFile: inputs.file,
          UploadedOn: new Date().toISOString(),
          Active: 1,
        });
        return { recordset: [] };
      }
      if (sql.includes("FROM dbo.CourseAssignments ca")) {
        return {
          recordset: state.assignments
            .filter((a) => a.Active === 1)
            .map((a) => ({
              ...a,
              CourseName: (state.courses.find((c) => c.CourseId == a.CourseId) || {}).CourseName,
            })),
        };
      }

      throw new Error("Unhandled fake SQL: " + sql);
    },
  };
}

const dbModulePath = require.resolve("../src/config/db.js");
require.cache[dbModulePath] = {
  id: dbModulePath,
  filename: dbModulePath,
  loaded: true,
  exports: { connectDB: async () => ({ request: makeRequest }) },
};

const teacherRoutes = require("../src/routes/teacher");
const adminRoutes = require("../src/routes/admin");

const app = express();
app.use(express.json());
app.use("/api/teacher", teacherRoutes);
app.use("/api/admin", adminRoutes);

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1h" });
}

const adminToken = signToken({
  UserId: 1,
  UserName: "citn_admin",
  UserTypeId: 1,
  role: "admin",
  StudentId: null,
  EmployeeId: null, // Critical: real admin accounts often have EmployeeId = null
});

const teacherToken = signToken({
  UserId: 2,
  UserName: "prof_sharma",
  UserTypeId: 2,
  role: "teacher",
  StudentId: null,
  EmployeeId: 10,
});

const studentToken = signToken({
  UserId: 3,
  UserName: "CITN/01/101",
  UserTypeId: 3,
  role: "student",
  StudentId: 101,
  EmployeeId: null,
});

const server = app.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;

  const req = async (method, url, token, body) => {
    const headers = { Authorization: `Bearer ${token}` };
    let payloadBody;
    if (body instanceof FormData) {
      payloadBody = body;
    } else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payloadBody = JSON.stringify(body);
    }
    const res = await fetch(base + url, { method, headers, body: payloadBody });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  let pass = 0, fail = 0;
  const check = (name, cond, extra) => {
    if (cond) {
      pass++;
      console.log("  ✅", name);
    } else {
      fail++;
      console.log("  ❌", name, extra !== undefined ? JSON.stringify(extra) : "");
    }
  };

  try {
    console.log("\n1) Admin accesses faculty courses, students, and exams");
    const cRes = await req("GET", "/api/teacher/my/courses", adminToken);
    check("admin gets ALL active courses (2)", cRes.status === 200 && cRes.data.courses?.length === 2, cRes);

    const sRes = await req("GET", "/api/teacher/mycourse/students", adminToken);
    check("admin gets ALL active students (2)", sRes.status === 200 && sRes.data.students?.length === 2, sRes);

    const exRes = await req("GET", "/api/teacher/exams/course/2", adminToken);
    check("admin fetches exams for course 2", exRes.status === 200 && exRes.data.exams?.length === 1, exRes);

    console.log("\n2) Admin uploads, reads, and updates student marks (EmployeeId = null)");
    const up1 = await req("POST", "/api/teacher/marks/student/102/course/2/exam/12", adminToken, {
      theory: 50,
      practical: 35,
      assignment: 0,
      viva: 0,
    });
    check("admin uploads marks => 200", up1.status === 200 && up1.data.success === true, up1);
    check("percentage calculated (85.00)", up1.data.percentage === "85.00", up1.data);
    check("grade calculated (A+)", up1.data.grade === "A+", up1.data);
    check("checkedBy falls back to admin UserName", up1.data.checkedBy === "citn_admin", up1.data);

    const get1 = await req("GET", "/api/teacher/marks/student/102/course/2/exam/12", adminToken);
    check("admin reads existing marks", get1.status === 200 && get1.data.exists === true && get1.data.marks.TheoryObtainMarks === 50, get1);

    // Update via /api/admin/marks/* route as well
    const up2 = await req("PUT", "/api/admin/marks/student/102/course/2/exam/12", adminToken, {
      theory: 45,
      practical: 30,
      assignment: 0,
      viva: 0,
    });
    check("admin updates marks via /api/admin/marks => 200", up2.status === 200 && up2.data.percentage === "75.00" && up2.data.grade === "A", up2);
    check("upsert updated in-place (still 1 record)", state.marks.length === 1);

    console.log("\n3) Validation — marks exceeding max rejected");
    const bad = await req("POST", "/api/admin/marks/student/102/course/2/exam/12", adminToken, {
      theory: 99, // max is 60
      practical: 10,
    });
    check("exceeding max marks => 400", bad.status === 400, bad);

    console.log("\n4) Teacher permissions — allowed on assigned course, blocked on unassigned");
    const tCourses = await req("GET", "/api/teacher/my/courses", teacherToken);
    check("teacher sees only assigned course (1)", tCourses.status === 200 && tCourses.data.courses?.length === 1, tCourses);

    const tAllowed = await req("POST", "/api/teacher/marks/student/101/course/1/exam/11", teacherToken, {
      theory: 40,
      practical: 25,
      assignment: 8,
      viva: 7,
    });
    check("teacher uploads marks for assigned course => 200", tAllowed.status === 200 && tAllowed.data.checkedBy === "Prof. Sharma", tAllowed);

    const tBlocked = await req("POST", "/api/teacher/marks/student/102/course/2/exam/12", teacherToken, {
      theory: 40,
      practical: 20,
    });
    check("teacher blocked from unassigned course => 403", tBlocked.status === 403, tBlocked);

    console.log("\n5) Listing & deleting marks");
    const adminAll = await req("GET", "/api/admin/marks/all", adminToken);
    check("admin sees marks across ALL courses (2)", adminAll.status === 200 && adminAll.data.length === 2, adminAll);

    const teacherAll = await req("GET", "/api/teacher/marks/all", teacherToken);
    check("teacher sees marks only for assigned course (1)", teacherAll.status === 200 && teacherAll.data.length === 1, teacherAll);

    const delAdmin = await req("DELETE", `/api/admin/marks/${state.marks[0].MarksId}`, adminToken);
    check("admin deletes marks record => 200", delAdmin.status === 200 && state.marks.length === 1, delAdmin);

    console.log("\n6) Admin faculty resource & assignment upload permissions");
    const fdRes = new FormData();
    fdRes.append("file", new Blob(["dummy resource pdf"], { type: "application/pdf" }), "notes.pdf");
    const upRes = await req("POST", "/api/teacher/upload/resource/2", adminToken, fdRes);
    check("admin uploads course resource on any course => 200", upRes.status === 200 && !!upRes.data.fileName, upRes);

    const listRes = await req("GET", "/api/teacher/my/resources", adminToken);
    check("admin lists all course resources", listRes.status === 200 && listRes.data.resources?.length === 1, listRes);

    const delRes = await req("DELETE", `/api/teacher/resource/delete/2/${state.resources[0].ResourceId}`, adminToken);
    check("admin deletes course resource => 200", delRes.status === 200 && state.resources.length === 0, delRes);

    const fdAssn = new FormData();
    fdAssn.append("file", new Blob(["dummy assignment"], { type: "application/pdf" }), "hw1.pdf");
    const upAssn = await req("POST", "/api/teacher/upload/assignment/2", adminToken, fdAssn);
    check("admin uploads assignment on any course => 200", upAssn.status === 200 && !!upAssn.data.fileName, upAssn);

    console.log("\n7) Student role blocked from marks mutation");
    const stuTry = await req("POST", "/api/teacher/marks/student/101/course/1/exam/11", studentToken, {
      theory: 50,
    });
    check("student blocked from uploading marks => 403", stuTry.status === 403, stuTry);
  } catch (err) {
    fail++;
    console.error("SMOKE TEST ERROR:", err);
  } finally {
    for (const f of createdFiles) {
      try {
        if (fs.existsSync(f)) fs.unlinkSync(f);
      } catch {}
    }
    console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
    server.close(() => process.exit(fail ? 1 : 0));
  }
});
