/* eslint-disable */
// Lifecycle smoke test for certificates.
//
// Fakes the mssql pool with an in-memory store and the PDF renderer with
// a REAL tiny file written to the real certificates/generated directory,
// so the actual controller logic — duplicate prevention, unique IDs,
// permissions, verify, storage cleanup, delete and regeneration with
// canonical student/course data — runs without a SQL Server or MS Word.

const path = require("path");
const fs = require("fs");
const express = require("express");

const {
  GENERATED_DIR,
  generatedFilePath,
} = require("../src/utils/certificateFiles");

// Track files the renderer creates during this run so they never leak.
const filesCreated = [];

// ---------- Mock renderer (creates a real placeholder PDF on disk) ----------
let renderSeq = 0;
function renderCertificatePdfMock({
  studentName,
  fathersName,
  courseName,
  courseDuration,
  registrationNumber,
}) {
  // Capture the canonical data the renderer was given, so tests can
  // assert generation/regeneration pass the SAME source-of-truth data.
  renderCertificatePdfMock.calls.push({
    studentName,
    fathersName,
    courseName,
    courseDuration,
    registrationNumber,
  });

  const reg = String(registrationNumber || "STUDENT").replace(/[^A-Z0-9_-]/g, "_");
  renderSeq += 1;
  const pdfFileName = `certificate_${reg}_MOCK${renderSeq}.pdf`;
  if (!fs.existsSync(GENERATED_DIR)) fs.mkdirSync(GENERATED_DIR, { recursive: true });
  // Minimal valid PDF bytes — enough for fs checks and streaming.
  fs.writeFileSync(
    generatedFilePath(pdfFileName),
    `%PDF-1.4 mock certificate for ${studentName} / ${fathersName} / ${courseName} / ${courseDuration}`
  );
  filesCreated.push(pdfFileName);
  return Promise.resolve({ pdfFileName, pdfPath: generatedFilePath(pdfFileName) });
}
renderCertificatePdfMock.calls = [];

const filesModulePath = require.resolve("../src/utils/certificateFiles.js");
require.cache[filesModulePath] = {
  id: filesModulePath,
  filename: filesModulePath,
  loaded: true,
  exports: {
    CERTIFICATE_TYPES: ["basic", "account", "diploma", "diploma_with_image", "certificate_with_image"],
    ALLOWED_GRADES: ["S", "A", "B", "C", "D", "E", "F"],
    IMAGE_CERTIFICATE_TYPES: ["diploma_with_image", "certificate_with_image"],
    isImageCertificateType: (t) =>
      ["diploma_with_image", "certificate_with_image"].includes(String(t || "")),
    GENERATED_DIR,
    renderCertificatePdf: renderCertificatePdfMock,
    generatedFilePath,
    generatedFileExists: (f) => {
      try {
        return !!f && fs.existsSync(generatedFilePath(f));
      } catch {
        return false;
      }
    },
    removeGeneratedCertificate: (f) => {
      try {
        const p = generatedFilePath(f);
        if (fs.existsSync(p)) fs.unlinkSync(p);
        return true;
      } catch {
        return false;
      }
    },
    removeFileQuiet: () => true,
  },
};

// ---------- In-memory "database" ----------
const db = {
  certificates: [],
  nextId: 1,
  // Canonical source-of-truth tables (StudentRegistration + MasterCourse).
  students: {
    "1575": {
      name: "RAHUL SHARMA",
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

      // --- canonical student + course fetch ---
      if (sql.includes("FROM StudentRegistration s")) {
        const s = db.students[String(inputs.studentId)];
        // Support simulating a student whose canonical Father's Name /
        // Course Duration have been filled in (data completeness check).
        return { recordset: s ? [{ ...s }] : [] };
      }

      // --- duplicate / raced check ---
      if (
        sql.includes("SELECT TOP 1 * FROM dbo.StudentCertificate") &&
        sql.includes("CertificateType = @type")
      ) {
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

      // --- hard delete ---
      if (sql.startsWith("DELETE FROM dbo.StudentCertificate")) {
        const idx = db.certificates.findIndex(
          (c) => c.CertificateId == inputs.id && c.Active === 1
        );
        if (idx >= 0) {
          db.certificates.splice(idx, 1);
          return { recordset: [], rowsAffected: [1] };
        }
        return { recordset: [], rowsAffected: [0] };
      }

      // --- insert ---
      if (sql.startsWith("INSERT INTO dbo.StudentCertificate")) {
        if (
          db.certificates.some((c) => c.CertificateNumber === inputs.certificateNumber)
        ) {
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
          FathersName: inputs.fathersName,
          CourseDuration: inputs.courseDuration,
          RegistrationNumber: inputs.registrationNumber,
          EmailId: inputs.emailId,
          CourseName: inputs.courseName,
          CertificateType: inputs.type,
          Grade: inputs.grade,
          DateOfJoining: inputs.dateOfJoining,
          CompletionDate: inputs.completionDate,
          IssueDate: inputs.issueDate,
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
        const row = db.certificates.find(
          (c) => c.CertificateId == inputs.id && c.Active === 1
        );
        return { recordset: row ? [{ ...row }] : [] };
      }

      // --- restore: SET PdfFileName = @pdf ---
      if (sql.includes("SET PdfFileName = @pdf")) {
        const row = db.certificates.find((c) => c.CertificateId == inputs.id);
        if (row) {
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

        const pageMatch = sql.match(/OFFSET (\d+) ROWS FETCH NEXT (\d+) ROWS ONLY/);
        if (pageMatch) {
          const offset = parseInt(pageMatch[1], 10);
          const fetchN = parseInt(pageMatch[2], 10);
          const totalCount = rows.length;
          return {
            recordset: rows.slice(offset, offset + fetchN).map((r) => ({ ...r, TotalCount: totalCount })),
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
        return { recordset: Object.entries(map).map(([type, count]) => ({ type, count })) };
      }

      // --- student "my" list (only background-image certificate types) ---
      if (sql.includes("WHERE StudentId = @studentId AND Active = 1")) {
        const imageTypes = ["diploma_with_image", "certificate_with_image"];
        const imageOnly = sql.includes("CertificateType IN");
        const rows = db.certificates
          .filter(
            (c) =>
              c.StudentId == inputs.studentId &&
              c.Active === 1 &&
              (!imageOnly || imageTypes.includes(c.CertificateType))
          )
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
app.delete("/admin/cert/:id", as(ADMIN), certificate.deleteCertificate);
app.get("/studentA/my", as(STUDENT_A), certificate.getMyCertificates);
app.get("/studentA/my/:id/download", as(STUDENT_A), certificate.downloadMyCertificate);
app.get("/studentB/my", as(STUDENT_B), certificate.getMyCertificates);
app.get("/verify/:certificateNumber", certificate.verifyCertificate);

function countDocxOnDisk() {
  return fs.readdirSync(GENERATED_DIR).filter((f) => f.endsWith(".docx")).length;
}
function countTempPdfOnDisk() {
  return fs.readdirSync(GENERATED_DIR).filter((f) => f.endsWith("_temp.pdf")).length;
}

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

  let pass = 0,
    fail = 0;
  const check = (name, cond, extra) => {
    if (cond) {
      pass++;
      console.log("  ✅", name);
    } else {
      fail++;
      console.log("  ❌", name, extra !== undefined ? JSON.stringify(extra).slice(0, 300) : "");
    }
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

  try {
    console.log("\n1) Generate certificate — ONE PDF, zero DOCX, canonical data");
    const g1 = await j("POST", "/admin/generate", payload);
    check("201 created", g1.status === 201, g1.data);
    check("certificate number CERT-2026-000001", g1.data?.certificate?.CertificateNumber === "CERT-2026-000001", g1.data);
    check("alreadyExists=false", g1.data?.alreadyExists === false);
    check("HasPdf=true", g1.data?.certificate?.HasPdf === true, g1.data?.certificate);
    check("HasDocx is NOT exposed (no docx)", g1.data?.certificate?.HasDocx === undefined);
    check("Father's Name populated", g1.data?.certificate?.FathersName === "SURESH SHARMA", g1.data?.certificate);
    check("Course Duration populated", g1.data?.certificate?.CourseDuration === "12 MONTHS", g1.data?.certificate);
    const lastCall1 = renderCertificatePdfMock.calls.at(-1);
    check("renderer got Father's Name from canonical data", lastCall1.fathersName === "SURESH SHARMA", lastCall1);
    check("renderer got Course Duration from canonical data", lastCall1.courseDuration === "12 MONTHS", lastCall1);
    const pdfName1 = g1.data?.certificate?.PdfUrl?.split("/").pop();
    check("physical PDF exists on disk", !!pdfName1 && fs.existsSync(generatedFilePath(pdfName1)), pdfName1);
    check("ZERO .docx files on disk after generation", countDocxOnDisk() === 0);
    check("ZERO _temp.pdf files on disk", countTempPdfOnDisk() === 0);

    console.log("\n2) Duplicate protection (same student+course+type)");
    const g2 = await j("POST", "/admin/generate", payload);
    check("200 (not created again)", g2.status === 200, g2.status);
    check("alreadyExists=true", g2.data?.alreadyExists === true, g2.data);
    check("same certificate number returned", g2.data?.certificate?.CertificateNumber === "CERT-2026-000001");
    check("only 1 record in db", db.certificates.length === 1);
    check("no extra render on duplicate request", renderCertificatePdfMock.calls.length === 1);

    console.log("\n3) Different type => new certificate, unique sequential ID");
    const g3 = await j("POST", "/admin/generate", { ...payload, type: "diploma" });
    check("201 created", g3.status === 201, g3.data);
    check("number CERT-2026-000002", g3.data?.certificate?.CertificateNumber === "CERT-2026-000002", g3.data?.certificate);
    check("exactly 2 PDFs on disk for 2 certs", fs.readdirSync(GENERATED_DIR).filter((f) => f.includes("_MOCK") && f.endsWith(".pdf")).length === 2);

    console.log("\n4) Admin list + search + filter + pagination");
    const l1 = await j("GET", "/admin/list");
    check("2 certificates listed", Array.isArray(l1.data) && l1.data.length === 2, l1.data);
    const l2 = await j("GET", "/admin/list?search=CERT-2026-000002");
    check("search by certificate ID", l2.data.length === 1 && l2.data[0].CertificateNumber === "CERT-2026-000002");
    const l4 = await j("GET", "/admin/list?type=diploma");
    check("filter by type", l4.data.length === 1 && l4.data[0].CertificateType === "diploma");
    const p1 = await j("GET", "/admin/list?page=1&pageSize=1");
    check("paginated shape {items,total}", Array.isArray(p1.data.items) && p1.data.total === 2, p1.data);

    console.log("\n5) Stats");
    const st = await j("GET", "/admin/stats");
    check("total=2 issued=2", st.data.total === 2 && st.data.issued === 2, st.data);

    console.log("\n6) Details + admin PDF download (no docx)");
    const d1 = await j("GET", "/admin/cert/1");
    check("details returned", d1.status === 200 && d1.data.CertificateNumber === "CERT-2026-000001");
    const dl = await j("GET", "/admin/cert/1/download?format=pdf");
    check("pdf download streams", dl.status === 200 && dl.data.byteLength > 10, dl.status);
    check(
      "attachment uses <number>.pdf",
      (dl.headers.get("content-disposition") || "").includes("CERT-2026-000001.pdf")
    );
    // docx format request must NOT return a word document
    const dlDocx = await j("GET", "/admin/cert/1/download?format=docx");
    check("docx format request still serves PDF (no docx asset)", (dlDocx.headers.get("content-type") || "").includes("application/pdf"));

    console.log("\n7) Student self-access — only BACKGROUND-IMAGE certificates shown");
    // Students only see certificate types with a background image.
    // Create an image-type certificate (cert 3) alongside plain ones.
    const gImg = await j("POST", "/admin/generate", { ...payload, type: "certificate_with_image" });
    check("image cert generated (cert 3)", gImg.status === 201 && gImg.data?.certificate?.CertificateId === 3, gImg.data);

    // Student A owns basic(1), diploma(2, plain), certificate_with_image(3).
    const myA = await j("GET", "/studentA/my");
    check("student A sees ONLY the image cert (plain types hidden)", myA.data.length === 1 && myA.data[0].CertificateType === "certificate_with_image", myA.data);
    const myB = await j("GET", "/studentB/my");
    check("student B sees none", myB.data.length === 0);

    // Student A can open the image cert...
    const dlAimg = await j("GET", "/studentA/my/3/download?format=pdf");
    check("student A downloads own image cert (200)", dlAimg.status === 200, dlAimg.status);
    // ...but NOT the plain (no-background) cert, even though it is theirs.
    const dlAplain = await j("GET", "/studentA/my/1/download?format=pdf");
    check("student A blocked from plain/no-bg cert (404)", dlAplain.status === 404, dlAplain.status);
    // Another student is blocked from the image cert.
    const dlB = await j("GET", "/studentB/my/3/download?format=pdf");
    check("student B blocked from other student's cert (403/404)", [403, 404].includes(dlB.status), dlB.status);

    console.log("\n8) Public verification");
    const v1 = await j("GET", "/verify/cert-2026-000001");
    check("valid certificate verifies (case-insensitive)", v1.status === 200 && v1.data.valid === true, v1.data);
    check("no private email exposed", v1.data.certificate && !("EmailId" in v1.data.certificate));
    const v2 = await j("GET", "/verify/CERT-2026-999999");
    check("unknown ID => 404 invalid", v2.status === 404 && v2.data.valid === false);

    console.log("\n9) Revoke / restore");
    const r1 = await j("PUT", "/admin/cert/1/status", { status: "Revoked" });
    check("revoked", r1.status === 200 && r1.data.certificate.Status === "Revoked", r1.data);
    const r2 = await j("PUT", "/admin/cert/1/status", { status: "Issued" });
    check("restored", r2.data.certificate.Status === "Issued");
    const rBad = await j("PUT", "/admin/cert/1/status", { status: "Hacked" });
    check("invalid status rejected", rBad.status === 400);

    console.log("\n10) Validation — missing canonical data is rejected, not blank");
    const bad2 = await j("POST", "/admin/generate", { ...payload, studentId: 424242 });
    check("unknown student => 400/404 with message", [400, 404].includes(bad2.status) && !!bad2.data.message, bad2);
    const bad3 = await j("POST", "/admin/generate", { ...payload, grade: "Z" });
    check("invalid grade => 400", bad3.status === 400);

    console.log("\n11) DELETE — DB record AND physical PDF removed");
    const pdfBefore = g3.data?.certificate?.PdfUrl?.split("/").pop();
    check("diploma PDF exists before delete", !!pdfBefore && fs.existsSync(generatedFilePath(pdfBefore)), pdfBefore);
    const del = await j("DELETE", "/admin/cert/2");
    check("delete returns success", del.status === 200 && del.data.success === true, del.data);
    check("DB record removed", db.certificates.find((c) => c.CertificateId === 2) === undefined);
    check("physical PDF removed from disk", !fs.existsSync(generatedFilePath(pdfBefore)), pdfBefore);
    const lAfter = await j("GET", "/admin/list");
    check(
      "admin list no longer contains deleted cert (others remain)",
      lAfter.data.length === 2 &&
        lAfter.data.some((c) => c.CertificateId === 1) &&
        lAfter.data.some((c) => c.CertificateId === 3) &&
        !lAfter.data.some((c) => c.CertificateId === 2),
      lAfter.data?.map((c) => c.CertificateId)
    );
    const vDel = await j("GET", "/verify/CERT-2026-000002");
    check("deleted cert no longer verifies", vDel.status === 404);

    console.log("\n12) DELETE with missing PDF on disk still succeeds (graceful)");
    // Manually remove cert 1's PDF to simulate manual storage deletion.
    const pdf1 = g1.data?.certificate?.PdfUrl?.split("/").pop();
    fs.unlinkSync(generatedFilePath(pdf1));
    check("simulated missing PDF", !fs.existsSync(generatedFilePath(pdf1)));
    const delMissing = await j("DELETE", "/admin/cert/1");
    check("delete with missing file => 200", delMissing.status === 200, delMissing.data);
    check("DB record removed even though file was missing", db.certificates.find((c) => c.CertificateId === 1) === undefined);
    check("response lists file as already-missing", Array.isArray(delMissing.data.filesMissing) && delMissing.data.filesMissing.length === 1, delMissing.data);

    console.log("\n13) REGENERATION AFTER DELETE — canonical Father's Name + Duration");
    renderCertificatePdfMock.calls.length = 0;
    const g4 = await j("POST", "/admin/generate", payload);
    check("regenerated => 201", g4.status === 201, g4.data);
    check("new certificate issued after permanent delete", !!g4.data?.certificate?.CertificateNumber, g4.data?.certificate);
    const regenNumber = g4.data?.certificate?.CertificateNumber;
    check("regenerated number uses current-year sequence", /^CERT-2026-\d{6}$/.test(regenNumber), regenNumber);
    check(
      "Father's Name correct after regeneration",
      g4.data?.certificate?.FathersName === "SURESH SHARMA",
      g4.data?.certificate
    );
    check(
      "Course Duration correct after regeneration",
      g4.data?.certificate?.CourseDuration === "12 MONTHS",
      g4.data?.certificate
    );
    const regenCall = renderCertificatePdfMock.calls.at(-1);
    check("regeneration rendered with canonical Father's Name", regenCall.fathersName === "SURESH SHARMA", regenCall);
    check("regeneration rendered with canonical Course Duration", regenCall.courseDuration === "12 MONTHS", regenCall);
    const pdf3 = g4.data?.certificate?.PdfUrl?.split("/").pop();
    check("exactly ONE physical PDF for the regenerated cert", !!pdf3 && fs.existsSync(generatedFilePath(pdf3)), pdf3);
    check("still ZERO .docx on disk", countDocxOnDisk() === 0);
    check("still ZERO _temp.pdf on disk", countTempPdfOnDisk() === 0);

    console.log("\n14) RECOVERY — record exists but PDF lost: generate restores SAME number");
    const pdf3path = generatedFilePath(pdf3);
    fs.unlinkSync(pdf3path); // manually delete storage while DB record stays
    const g5 = await j("POST", "/admin/generate", payload);
    check("generate after manual file loss => alreadyExists (same record)", g5.data?.alreadyExists === true, g5.data);
    check("same certificate number preserved on recovery", g5.data?.certificate?.CertificateNumber === regenNumber, { got: g5.data?.certificate?.CertificateNumber, expected: regenNumber });
    check("PDF restored on disk", fs.existsSync(generatedFilePath(g5.data.certificate.PdfUrl.split("/").pop())));
    check("Father's Name still correct on recovery", g5.data?.certificate?.FathersName === "SURESH SHARMA");
    check("Course Duration still correct on recovery", g5.data?.certificate?.CourseDuration === "12 MONTHS");
    // DB still holds the image cert (3) + the recovered basic cert;
    // recovery must not have created a duplicate of the basic one.
    const basicCerts = db.certificates.filter(
      (c) => c.StudentId === 1575 && c.CourseId === 7 && c.CertificateType === "basic"
    );
    check("no duplicate basic record created on recovery", basicCerts.length === 1, basicCerts.map((c) => c.CertificateNumber));

    console.log("\n15) Final storage invariant — one PDF per live certificate");
    const livePdfs = db.certificates
      .map((c) => c.PdfFileName)
      .every((f) => f && fs.existsSync(generatedFilePath(f)));
    check("every live certificate has exactly one existing PDF", livePdfs);
    check("zero docx in storage", countDocxOnDisk() === 0);
    check("zero temp pdf in storage", countTempPdfOnDisk() === 0);
  } catch (err) {
    fail++;
    console.error("TEST HARNESS ERROR:", err);
  } finally {
    // Clean up any mock files this run created.
    for (const f of filesCreated) {
      try {
        const p = generatedFilePath(f);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {
        /* ignore */
      }
    }
    console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
    server.close(() => process.exit(fail ? 1 : 0));
  }
});
