/* eslint-disable */
// Throwaway smoke test for the certificate flow.
// Fakes the mssql pool with an in-memory store so the REAL controller
// logic (duplicate prevention, unique IDs, permissions, verify) runs
// without a SQL Server instance.

const path = require("path");
const express = require("express");
const http = require("http");

// ---------- In-memory "database" ----------
const db = {
  certificates: [],
  nextId: 1,
  students: {
    "1575": {
      name: "RAHUL SHARMA ",
      FathersName: "SURESH SHARMA",
      RegistrationNumber: "CITN/024/1830",
      EmailId: "rahul@example.com",
      CourseName: "DIPLOMA IN COMPUTER APPLICATION",
      CourseDuration: "12 MONTHS",
    },
  },
};

function makeRequest() {
  const inputs = {};
  return {
    input(name, value) {
      inputs[name] = value;
      return this;
    },
    async query(q) {
      const sql = q.replace(/\s+/g, " ").trim();

      // --- student + course fetch ---
      if (sql.includes("FROM StudentRegistration s")) {
        const s = db.students[String(inputs.studentId)];
        return { recordset: s ? [{ ...s }] : [] };
      }

      // --- duplicate / raced check ---
      if (sql.includes("SELECT TOP 1 * FROM dbo.StudentCertificate") && sql.includes("CertificateType = @type")) {
        const rows = db.certificates
          .filter(
            (c) =>
              c.StudentId == inputs.studentId &&
              c.CourseId == inputs.courseId &&
              c.CertificateType === inputs.type &&
              c.Active === 1
          )
          .sort((a, b) => b.CreatedOn - a.CreatedOn);
        return { recordset: rows.slice(0, 1).map((r) => ({ ...r })) };
      }

      // --- max sequence for cert number ---
      if (sql.includes("MAX(TRY_CAST(RIGHT(CertificateNumber, 6) AS INT))")) {
        const prefix = String(inputs.prefix).replace("%", "");
        const seqs = db.certificates
          .filter((c) => c.CertificateNumber.startsWith(prefix))
          .map((c) => parseInt(c.CertificateNumber.slice(-6), 10));
        return { recordset: [{ maxSeq: seqs.length ? Math.max(...seqs) : null }] };
      }

      // --- insert ---
      if (sql.startsWith("INSERT INTO dbo.StudentCertificate")) {
        // unique constraints
        if (db.certificates.some((c) => c.CertificateNumber === inputs.certificateNumber)) {
          const err = new Error("dup number");
          err.number = 2601;
          throw err;
        }
        if (
          db.certificates.some(
            (c) =>
              c.StudentId == inputs.studentId &&
              c.CourseId == inputs.courseId &&
              c.CertificateType === inputs.type &&
              c.Active === 1
          )
        ) {
          const err = new Error("dup active cert");
          err.number = 2601;
          throw err;
        }
        const row = {
          CertificateId: db.nextId++,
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
        db.certificates.push(row);
        return { recordset: [{ ...row }] };
      }

      // --- fetch by id ---
      if (sql.includes("WHERE CertificateId = @id AND Active = 1")) {
        const row = db.certificates.find((c) => c.CertificateId == inputs.id && c.Active === 1);
        return { recordset: row ? [{ ...row }] : [] };
      }

      // --- update file names ---
      if (sql.includes("SET DocxFileName = @docx")) {
        const row = db.certificates.find((c) => c.CertificateId == inputs.id);
        if (row) {
          row.DocxFileName = inputs.docx;
          row.PdfFileName = inputs.pdf;
          row.UpdatedOn = new Date();
        }
        return { recordset: [], rowsAffected: [1] };
      }

      // --- update status ---
      if (sql.includes("SET Status = @status")) {
        const row = db.certificates.find((c) => c.CertificateId == inputs.id);
        if (row) {
          row.Status = inputs.status;
          row.UpdatedOn = new Date();
        }
        return { recordset: [], rowsAffected: [1] };
      }

      // --- list ---
      if (sql.includes("FROM dbo.StudentCertificate c")) {
        let rows = db.certificates.filter((c) => c.Active === 1);
        if (inputs.search !== undefined) {
          const s = String(inputs.search).replace(/%/g, "").toLowerCase();
          rows = rows.filter((c) =>
            [c.StudentName, c.RegistrationNumber, c.CertificateNumber, c.CourseName, String(c.StudentId)]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(s))
          );
        }
        if (inputs.type !== undefined) rows = rows.filter((c) => c.CertificateType === inputs.type);
        if (inputs.status !== undefined) rows = rows.filter((c) => c.Status === inputs.status);
        rows = [...rows].sort((a, b) => b.CreatedOn - a.CreatedOn);

        // Paginated variant: OFFSET x ROWS FETCH NEXT y ROWS ONLY
        const pageMatch = sql.match(/OFFSET (\d+) ROWS FETCH NEXT (\d+) ROWS ONLY/);
        if (pageMatch) {
          const offset = parseInt(pageMatch[1], 10);
          const fetchN = parseInt(pageMatch[2], 10);
          const totalCount = rows.length;
          return {
            recordset: rows
              .slice(offset, offset + fetchN)
              .map((r) => ({ ...r, TotalCount: totalCount })),
          };
        }
        return { recordset: rows.map((r) => ({ ...r })) };
      }

      // --- stats totals ---
      if (sql.includes("SUM(CASE WHEN CAST(CreatedOn AS DATE)")) {
        const rows = db.certificates.filter((c) => c.Active === 1);
        const today = new Date().toDateString();
        return {
          recordset: [
            {
              total: rows.length,
              today: rows.filter((c) => c.CreatedOn.toDateString() === today).length,
              thisMonth: rows.length,
              thisYear: rows.length,
              issued: rows.filter((c) => c.Status === "Issued").length,
              revoked: rows.filter((c) => c.Status === "Revoked").length,
            },
          ],
        };
      }

      // --- stats by type ---
      if (sql.includes("GROUP BY CertificateType")) {
        const map = {};
        db.certificates.filter((c) => c.Active === 1).forEach((c) => {
          map[c.CertificateType] = (map[c.CertificateType] || 0) + 1;
        });
        return {
          recordset: Object.entries(map).map(([type, count]) => ({ type, count })),
        };
      }

      // --- student "my" list ---
      if (sql.includes("WHERE StudentId = @studentId AND Active = 1")) {
        const rows = db.certificates
          .filter((c) => c.StudentId == inputs.studentId && c.Active === 1)
          .sort((a, b) => b.CreatedOn - a.CreatedOn);
        return { recordset: rows.map((r) => ({ ...r })) };
      }

      // --- verify ---
      if (sql.includes("WHERE UPPER(CertificateNumber) = @certificateNumber")) {
        const row = db.certificates.find(
          (c) => c.CertificateNumber.toUpperCase() === inputs.certificateNumber && c.Active === 1
        );
        return { recordset: row ? [{ ...row }] : [] };
      }

      throw new Error("FAKE DB: unhandled query: " + sql.slice(0, 120));
    },
  };
}

// Inject fake connectDB BEFORE the controller is required
const dbModulePath = require.resolve("../src/config/db.js");
require.cache[dbModulePath] = {
  id: dbModulePath,
  filename: dbModulePath,
  loaded: true,
  exports: { connectDB: async () => ({ request: makeRequest }) },
};

const certificate = require("../src/controllers/certificateController");

// ---------- Test app ----------
const app = express();
app.use(express.json());

function as(user) {
  return (req, res, next) => {
    req.user = user;
    next();
  };
}

const ADMIN = { UserId: 1, UserName: "admin", UserTypeId: 1, role: "admin" };
const STUDENT_A = { UserId: 2, UserName: "stuA", UserTypeId: 3, role: "student", StudentId: 1575 };
const STUDENT_B = { UserId: 3, UserName: "stuB", UserTypeId: 3, role: "student", StudentId: 9999 };

app.post("/admin/generate", as(ADMIN), certificate.generateCertificate);
app.get("/admin/list", as(ADMIN), certificate.listCertificates);
app.get("/admin/stats", as(ADMIN), certificate.getCertificateStats);
app.get("/admin/cert/:id", as(ADMIN), certificate.getCertificateDetails);
app.get("/admin/cert/:id/download", as(ADMIN), certificate.downloadCertificateAdmin);
app.put("/admin/cert/:id/status", as(ADMIN), certificate.updateCertificateStatus);
app.get("/studentA/my", as(STUDENT_A), certificate.getMyCertificates);
app.get("/studentA/my/:id/download", as(STUDENT_A), certificate.downloadMyCertificate);
app.get("/studentB/my", as(STUDENT_B), certificate.getMyCertificates);
app.get("/studentB/my/:id/download", as(STUDENT_B), certificate.downloadMyCertificate);
app.get("/verify/:certificateNumber", certificate.verifyCertificate);

const server = app.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const j = async (method, url, body) => {
    const res = await fetch(base + url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    const ct = res.headers.get("content-type") || "";
    if (ct.includes("json")) data = await res.json();
    else data = await res.arrayBuffer();
    return { status: res.status, data, headers: res.headers };
  };

  let pass = 0, fail = 0;
  const check = (name, cond, extra) => {
    if (cond) { pass++; console.log("  ✅", name); }
    else { fail++; console.log("  ❌", name, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : ""); }
  };

  const payload = {
    studentId: 1575,
    courseId: 7,
    grade: "A",
    dateOfJoining: "2025-01-10",
    completionDate: "2026-01-10",
    issueDate: "2026-08-28",
    type: "basic",
  };

  console.log("\n1) Generate certificate (persists record)");
  const g1 = await j("POST", "/admin/generate", payload);
  check("201 created", g1.status === 201, g1);
  check("has certificate number CERT-2026-000001", g1.data?.certificate?.CertificateNumber === "CERT-2026-000001", g1.data);
  check("alreadyExists=false", g1.data?.alreadyExists === false);
  check("docx file created", g1.data?.certificate?.HasDocx === true, g1.data?.certificate);

  console.log("\n2) Duplicate protection (same student+course+type)");
  const g2 = await j("POST", "/admin/generate", payload);
  check("200 (not created again)", g2.status === 200, g2.status);
  check("alreadyExists=true", g2.data?.alreadyExists === true, g2.data);
  check("same certificate number returned", g2.data?.certificate?.CertificateNumber === "CERT-2026-000001");
  check("only 1 record in db", db.certificates.length === 1);

  console.log("\n3) Different type => new certificate, unique sequential ID");
  const g3 = await j("POST", "/admin/generate", { ...payload, type: "diploma" });
  check("201 created", g3.status === 201, g3.data);
  check("number CERT-2026-000002", g3.data?.certificate?.CertificateNumber === "CERT-2026-000002", g3.data?.certificate);

  console.log("\n4) Admin list + search + filter");
  const l1 = await j("GET", "/admin/list");
  check("2 certificates listed", Array.isArray(l1.data) && l1.data.length === 2, l1.data);
  const l2 = await j("GET", "/admin/list?search=CERT-2026-000002");
  check("search by certificate ID", l2.data.length === 1 && l2.data[0].CertificateNumber === "CERT-2026-000002");
  const l3 = await j("GET", "/admin/list?search=rahul");
  check("search by student name", l3.data.length === 2, l3.data.length);
  const l4 = await j("GET", "/admin/list?type=diploma");
  check("filter by type", l4.data.length === 1 && l4.data[0].CertificateType === "diploma");

  console.log("\n4b) Server-side pagination");
  const p1 = await j("GET", "/admin/list?page=1&pageSize=1");
  check("paginated shape {items,total}", Array.isArray(p1.data.items) && p1.data.total === 2, p1.data);
  check("page 1 has 1 item", p1.data.items.length === 1);
  const p2 = await j("GET", "/admin/list?page=2&pageSize=1");
  check("page 2 has the other item", p2.data.items.length === 1 && p2.data.items[0].CertificateId !== p1.data.items[0].CertificateId, p2.data);
  const p3 = await j("GET", "/admin/list?page=3&pageSize=1");
  check("page past end is empty", p3.data.items.length === 0);

  console.log("\n5) Stats");
  const st = await j("GET", "/admin/stats");
  check("total=2 today=2 issued=2", st.data.total === 2 && st.data.today === 2 && st.data.issued === 2, st.data);

  console.log("\n6) Details + admin download");
  const d1 = await j("GET", "/admin/cert/1");
  check("details returned", d1.status === 200 && d1.data.CertificateNumber === "CERT-2026-000001");
  const dl = await j("GET", "/admin/cert/1/download?format=docx");
  check("docx download streams", dl.status === 200 && dl.data.byteLength > 1000, dl.status);
  check("attachment disposition", (dl.headers.get("content-disposition") || "").includes("CERT-2026-000001"));

  console.log("\n7) Student self-access + ownership enforcement");
  const myA = await j("GET", "/studentA/my");
  check("student A sees 2 own certs", myA.data.length === 2, myA.data);
  const myB = await j("GET", "/studentB/my");
  check("student B sees none", myB.data.length === 0);
  const dlA = await j("GET", "/studentA/my/1/download?format=docx");
  check("student A downloads own cert", dlA.status === 200);
  const dlB = await j("GET", "/studentB/my/1/download?format=docx");
  check("student B blocked (403)", dlB.status === 403, dlB.status);

  console.log("\n8) Public verification");
  const v1 = await j("GET", "/verify/cert-2026-000001");
  check("valid certificate verifies (case-insensitive)", v1.status === 200 && v1.data.valid === true, v1.data);
  check("no private email exposed", v1.data.certificate && !("EmailId" in v1.data.certificate));
  const v2 = await j("GET", "/verify/CERT-2026-999999");
  check("unknown ID => 404 invalid", v2.status === 404 && v2.data.valid === false);

  console.log("\n9) Revoke / restore");
  const r1 = await j("PUT", "/admin/cert/1/status", { status: "Revoked" });
  check("revoked", r1.status === 200 && r1.data.certificate.Status === "Revoked", r1.data);
  const v3 = await j("GET", "/verify/CERT-2026-000001");
  check("revoked cert verifies as invalid", v3.data.valid === false && v3.data.certificate.Status === "Revoked");
  const r2 = await j("PUT", "/admin/cert/1/status", { status: "Issued" });
  check("restored", r2.data.certificate.Status === "Issued");
  const rBad = await j("PUT", "/admin/cert/1/status", { status: "Hacked" });
  check("invalid status rejected", rBad.status === 400);

  console.log("\n10) Persistence across 'sessions' (records live in DB, not memory of a session)");
  const l5 = await j("GET", "/admin/list");
  check("certificates still listed after all operations", l5.data.length === 2);

  console.log("\n11) Invalid inputs");
  const bad1 = await j("POST", "/admin/generate", { studentId: 1575 });
  check("missing courseId => 400", bad1.status === 400);
  const bad2 = await j("POST", "/admin/generate", { ...payload, courseId: 8, type: "basic", studentId: 424242 });
  check("unknown student => 404", bad2.status === 404, bad2);
  const bad3 = await j("POST", "/admin/generate", { ...payload, grade: "Z" });
  check("invalid grade => 400", bad3.status === 400);

  console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
  server.close(() => process.exit(fail ? 1 : 0));
});
