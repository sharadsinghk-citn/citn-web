// backend/src/controllers/certificateController.js
//
// Persistent certificate management.
//
// Every generated certificate is stored permanently in
// dbo.StudentCertificate (see scripts/ensureCertificateSchema.js), so
// certificates survive logout / checkout / new sessions. The table is
// the single source of truth for the admin certificate list, student
// "My Certificates" view and the public verification endpoint.

const path = require("path");
const fs = require("fs");
const { connectDB } = require("../config/db");
const {
  CERTIFICATE_TYPES,
  ALLOWED_GRADES,
  renderCertificateDocuments,
  generatedFilePath,
  generatedFileExists,
} = require("../utils/certificateFiles");

/* ======================================================
   HELPERS
====================================================== */

function mapCertificate(row, req, options = {}) {
  if (!row) return null;

  const host = req ? `${req.protocol}://${req.get("host")}` : "";

  // Disk checks cost 2 fs syscalls per row — only do them for single
  // record views (details/download). For lists, presence of the stored
  // file name is authoritative enough.
  const checkDisk = options.checkDisk === true;

  return {
    CertificateId: row.CertificateId,
    CertificateNumber: row.CertificateNumber,
    StudentId: row.StudentId,
    CourseId: row.CourseId,
    StudentName: row.StudentName,
    RegistrationNumber: row.RegistrationNumber,
    EmailId: row.EmailId,
    CourseName: row.CourseName,
    CertificateType: row.CertificateType,
    Grade: row.Grade,
    DateOfJoining: row.DateOfJoining,
    CompletionDate: row.CompletionDate,
    IssueDate: row.IssueDate,
    Status: row.Status,
    GeneratedByName: row.GeneratedByName,
    CreatedOn: row.CreatedOn,
    UpdatedOn: row.UpdatedOn,
    HasPdf: checkDisk ? generatedFileExists(row.PdfFileName) : Boolean(row.PdfFileName),
    HasDocx: checkDisk ? generatedFileExists(row.DocxFileName) : Boolean(row.DocxFileName),
    PdfUrl:
      row.PdfFileName && host
        ? `${host}/certificates/${row.PdfFileName}`
        : null,
    DocxUrl:
      row.DocxFileName && host
        ? `${host}/certificates/${row.DocxFileName}`
        : null,
  };
}

/**
 * Generates the next unique public certificate number:
 *   CERT-<YEAR>-<6 digit sequence>   e.g. CERT-2026-000123
 */
async function nextCertificateNumber(pool) {
  const year = new Date().getFullYear();
  const prefix = `CERT-${year}-`;

  const result = await pool
    .request()
    .input("prefix", `${prefix}%`)
    .query(`
      SELECT MAX(TRY_CAST(RIGHT(CertificateNumber, 6) AS INT)) AS maxSeq
      FROM dbo.StudentCertificate
      WHERE CertificateNumber LIKE @prefix
    `);

  const nextSeq = (result.recordset[0]?.maxSeq || 0) + 1;
  return `${prefix}${String(nextSeq).padStart(6, "0")}`;
}

async function fetchCertificateRow(pool, certificateId) {
  const result = await pool
    .request()
    .input("id", certificateId)
    .query(`
      SELECT * FROM dbo.StudentCertificate
      WHERE CertificateId = @id AND Active = 1
    `);
  return result.recordset[0] || null;
}

/* ======================================================
   GENERATE + PERSIST  (ADMIN)
   POST /api/admin/certificate/generate
====================================================== */
exports.generateCertificate = async (req, res) => {
  try {
    const {
      studentId,
      courseId,
      grade,
      dateOfJoining,
      completionDate,
      issueDate,
      type,
    } = req.body;

    if (!studentId || !courseId) {
      return res.status(400).json({ message: "studentId and courseId are required" });
    }

    const certificateType = CERTIFICATE_TYPES.includes(type) ? type : "basic";

    if (grade && !ALLOWED_GRADES.includes(String(grade).toUpperCase())) {
      return res.status(400).json({
        message: `Invalid grade. Allowed grades: ${ALLOWED_GRADES.join(", ")}`,
      });
    }

    const pool = await connectDB();

    /* ---------- DUPLICATE PROTECTION ----------
       One valid certificate per student + course + type.
       If one already exists, return it instead of creating another. */
    const existingResult = await pool
      .request()
      .input("studentId", studentId)
      .input("courseId", courseId)
      .input("type", certificateType)
      .query(`
        SELECT TOP 1 * FROM dbo.StudentCertificate
        WHERE StudentId = @studentId
          AND CourseId = @courseId
          AND CertificateType = @type
          AND Active = 1
        ORDER BY CreatedOn DESC
      `);

    if (existingResult.recordset.length) {
      let existing = existingResult.recordset[0];

      // If the stored files were lost from disk, re-render them while
      // KEEPING the same certificate record + certificate number.
      if (
        !generatedFileExists(existing.PdfFileName) &&
        !generatedFileExists(existing.DocxFileName)
      ) {
        try {
          const files = await renderCertificateDocuments({
            studentName: existing.StudentName,
            fathersName: null,
            registrationNumber: existing.RegistrationNumber,
            courseName: existing.CourseName,
            courseDuration: null,
            grade: existing.Grade,
            dateOfJoining: existing.DateOfJoining,
            completionDate: existing.CompletionDate,
            issueDate: existing.IssueDate,
            type: existing.CertificateType,
          });

          await pool
            .request()
            .input("id", existing.CertificateId)
            .input("docx", files.docxFileName)
            .input("pdf", files.pdfFileName)
            .query(`
              UPDATE dbo.StudentCertificate
              SET DocxFileName = @docx, PdfFileName = @pdf, UpdatedOn = GETDATE()
              WHERE CertificateId = @id
            `);

          existing = await fetchCertificateRow(pool, existing.CertificateId);
        } catch (renderErr) {
          console.error("Certificate file restore failed:", renderErr.message);
        }
      }

      const mapped = mapCertificate(existing, req, { checkDisk: true });
      return res.json({
        success: true,
        alreadyExists: true,
        message: `Certificate already exists for this student, course and type (${existing.CertificateNumber}). Returning the existing certificate.`,
        certificate: mapped,
        previewUrl: mapped.PdfUrl || mapped.DocxUrl,
      });
    }

    /* ---------- FETCH STUDENT + COURSE DATA ---------- */
    const studentResult = await pool
      .request()
      .input("studentId", studentId)
      .input("courseId", courseId)
      .query(`
        SELECT TOP 1
          s.StudentFirstName + ' ' + ISNULL(s.StudentLastName,'') AS name,
          s.FathersName,
          s.RegistrationNumber,
          s.EmailId,
          mc.CourseName,
          mc.CourseDuration
        FROM StudentRegistration s
        JOIN StudentCourseMap scm ON scm.StudentId = s.StudentId
        JOIN MasterCourse mc ON mc.CourseId = scm.CourseId
        WHERE s.StudentId = @studentId AND mc.CourseId = @courseId
      `);

    if (!studentResult.recordset.length) {
      return res.status(404).json({ message: "Student or Course not found" });
    }

    const data = studentResult.recordset[0];

    /* ---------- RENDER FILES ---------- */
    const files = await renderCertificateDocuments({
      studentName: data.name,
      fathersName: data.FathersName,
      registrationNumber: data.RegistrationNumber,
      courseName: data.CourseName,
      courseDuration: data.CourseDuration,
      grade,
      dateOfJoining,
      completionDate,
      issueDate,
      type: certificateType,
    });

    /* ---------- PERSIST RECORD (with unique-number retry) ---------- */
    let inserted = null;
    let lastError = null;

    for (let attempt = 0; attempt < 5 && !inserted; attempt++) {
      const certificateNumber = await nextCertificateNumber(pool);

      try {
        const insertResult = await pool
          .request()
          .input("certificateNumber", certificateNumber)
          .input("studentId", studentId)
          .input("courseId", courseId)
          .input("studentName", (data.name || "").trim())
          .input("registrationNumber", data.RegistrationNumber || null)
          .input("emailId", data.EmailId || null)
          .input("courseName", data.CourseName || null)
          .input("type", certificateType)
          .input("grade", grade ? String(grade).toUpperCase() : null)
          .input("dateOfJoining", dateOfJoining || null)
          .input("completionDate", completionDate || null)
          .input("issueDate", issueDate || null)
          .input("docx", files.docxFileName)
          .input("pdf", files.pdfFileName)
          .input("generatedByUserId", req.user?.UserId || null)
          .input("generatedByName", req.user?.UserName || null)
          .query(`
            INSERT INTO dbo.StudentCertificate (
              CertificateNumber, StudentId, CourseId,
              StudentName, RegistrationNumber, EmailId, CourseName,
              CertificateType, Grade,
              DateOfJoining, CompletionDate, IssueDate,
              DocxFileName, PdfFileName,
              Status, GeneratedByUserId, GeneratedByName
            )
            OUTPUT INSERTED.*
            VALUES (
              @certificateNumber, @studentId, @courseId,
              @studentName, @registrationNumber, @emailId, @courseName,
              @type, @grade,
              @dateOfJoining, @completionDate, @issueDate,
              @docx, @pdf,
              'Issued', @generatedByUserId, @generatedByName
            )
          `);

        inserted = insertResult.recordset[0];
      } catch (err) {
        lastError = err;
        // 2601 / 2627 => unique index violation (number raced or
        // duplicate active certificate inserted concurrently)
        if (err.number === 2601 || err.number === 2627) {
          const raced = await pool
            .request()
            .input("studentId", studentId)
            .input("courseId", courseId)
            .input("type", certificateType)
            .query(`
              SELECT TOP 1 * FROM dbo.StudentCertificate
              WHERE StudentId = @studentId
                AND CourseId = @courseId
                AND CertificateType = @type
                AND Active = 1
              ORDER BY CreatedOn DESC
            `);

          if (raced.recordset.length) {
            const mapped = mapCertificate(raced.recordset[0], req);
            return res.json({
              success: true,
              alreadyExists: true,
              message: `Certificate already exists (${mapped.CertificateNumber}). Returning the existing certificate.`,
              certificate: mapped,
              previewUrl: mapped.PdfUrl || mapped.DocxUrl,
            });
          }
          // else: certificate number collision — retry with next number
        } else {
          throw err;
        }
      }
    }

    if (!inserted) {
      throw lastError || new Error("Could not allocate a unique certificate number");
    }

    const mapped = mapCertificate(inserted, req, { checkDisk: true });

    res.status(201).json({
      success: true,
      alreadyExists: false,
      message: `Certificate ${mapped.CertificateNumber} generated successfully`,
      certificate: mapped,
      previewUrl: mapped.PdfUrl || mapped.DocxUrl,
    });
  } catch (err) {
    console.error("Certificate Generate Error:", err);
    res.status(err.statusCode || 500).json({ message: err.message });
  }
};

/* ======================================================
   LIST + SEARCH + FILTER  (ADMIN)
   GET /api/admin/certificate/list
====================================================== */
exports.listCertificates = async (req, res) => {
  try {
    const { search, type, status, from, to } = req.query;
    const pool = await connectDB();

    let where = "WHERE c.Active = 1";
    const request = pool.request();

    if (search) {
      request.input("search", `%${String(search).trim()}%`);
      where += ` AND (
        c.StudentName LIKE @search
        OR c.RegistrationNumber LIKE @search
        OR c.CertificateNumber LIKE @search
        OR c.CourseName LIKE @search
        OR CAST(c.StudentId AS NVARCHAR(20)) LIKE @search
      )`;
    }

    if (type && type !== "all") {
      request.input("type", type);
      where += " AND c.CertificateType = @type";
    }

    if (status && status !== "all") {
      request.input("status", status);
      where += " AND c.Status = @status";
    }

    if (from) {
      request.input("from", from);
      where += " AND CAST(c.CreatedOn AS DATE) >= @from";
    }

    if (to) {
      request.input("to", to);
      where += " AND CAST(c.CreatedOn AS DATE) <= @to";
    }

    /* ---------- SERVER-SIDE PAGINATION ----------
       When ?page= is provided, return { items, total, page, pageSize }
       using OFFSET/FETCH so only one page of rows leaves the database.
       Without ?page= the legacy array response is preserved. */
    const page = parseInt(req.query.page, 10);

    if (page > 0) {
      const pageSize = Math.min(
        Math.max(parseInt(req.query.pageSize, 10) || 20, 1),
        100
      );
      const offset = (page - 1) * pageSize;

      const result = await request.query(`
        SELECT c.*, COUNT(*) OVER() AS TotalCount
        FROM dbo.StudentCertificate c
        ${where}
        ORDER BY c.CreatedOn DESC
        OFFSET ${offset} ROWS FETCH NEXT ${pageSize} ROWS ONLY
      `);

      const total = result.recordset[0]?.TotalCount || 0;

      return res.json({
        items: result.recordset.map((row) => mapCertificate(row, req)),
        total,
        page,
        pageSize,
      });
    }

    // Legacy (non-paginated) shape for backward compatibility
    const result = await request.query(`
      SELECT c.*
      FROM dbo.StudentCertificate c
      ${where}
      ORDER BY c.CreatedOn DESC
    `);

    res.json(result.recordset.map((row) => mapCertificate(row, req)));
  } catch (err) {
    console.error("Certificate List Error:", err);
    res.status(500).json({ message: err.message });
  }
};

/* ======================================================
   STATS  (ADMIN)
   GET /api/admin/certificate/stats
====================================================== */
exports.getCertificateStats = async (req, res) => {
  try {
    const pool = await connectDB();

    const [totalsResult, byTypeResult] = await Promise.all([
      pool.request().query(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN CAST(CreatedOn AS DATE) = CAST(GETDATE() AS DATE) THEN 1 ELSE 0 END) AS today,
          SUM(CASE WHEN MONTH(CreatedOn) = MONTH(GETDATE()) AND YEAR(CreatedOn) = YEAR(GETDATE()) THEN 1 ELSE 0 END) AS thisMonth,
          SUM(CASE WHEN YEAR(CreatedOn) = YEAR(GETDATE()) THEN 1 ELSE 0 END) AS thisYear,
          SUM(CASE WHEN Status = 'Issued' THEN 1 ELSE 0 END) AS issued,
          SUM(CASE WHEN Status = 'Revoked' THEN 1 ELSE 0 END) AS revoked
        FROM dbo.StudentCertificate
        WHERE Active = 1
      `),
      pool.request().query(`
        SELECT CertificateType AS type, COUNT(*) AS count
        FROM dbo.StudentCertificate
        WHERE Active = 1
        GROUP BY CertificateType
        ORDER BY COUNT(*) DESC
      `),
    ]);

    const totals = totalsResult.recordset[0] || {};

    res.json({
      total: totals.total || 0,
      today: totals.today || 0,
      thisMonth: totals.thisMonth || 0,
      thisYear: totals.thisYear || 0,
      issued: totals.issued || 0,
      revoked: totals.revoked || 0,
      byType: byTypeResult.recordset,
    });
  } catch (err) {
    console.error("Certificate Stats Error:", err);
    res.status(500).json({ message: err.message });
  }
};

/* ======================================================
   DETAILS  (ADMIN)
   GET /api/admin/certificate/:id
====================================================== */
exports.getCertificateDetails = async (req, res) => {
  try {
    const pool = await connectDB();
    const row = await fetchCertificateRow(pool, req.params.id);

    if (!row) {
      return res.status(404).json({ message: "Certificate not found" });
    }

    res.json(mapCertificate(row, req, { checkDisk: true }));
  } catch (err) {
    console.error("Certificate Details Error:", err);
    res.status(500).json({ message: err.message });
  }
};

/* ======================================================
   STATUS UPDATE (Revoke / Restore)  (ADMIN)
   PUT /api/admin/certificate/:id/status
====================================================== */
exports.updateCertificateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const allowed = ["Issued", "Revoked"];

    if (!allowed.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Allowed: ${allowed.join(", ")}`,
      });
    }

    const pool = await connectDB();
    const row = await fetchCertificateRow(pool, req.params.id);

    if (!row) {
      return res.status(404).json({ message: "Certificate not found" });
    }

    await pool
      .request()
      .input("id", req.params.id)
      .input("status", status)
      .query(`
        UPDATE dbo.StudentCertificate
        SET Status = @status, UpdatedOn = GETDATE()
        WHERE CertificateId = @id
      `);

    const updated = await fetchCertificateRow(pool, req.params.id);

    res.json({
      success: true,
      message: `Certificate marked as ${status}`,
      certificate: mapCertificate(updated, req),
    });
  } catch (err) {
    console.error("Certificate Status Error:", err);
    res.status(500).json({ message: err.message });
  }
};

/* ======================================================
   FILE DOWNLOAD / PREVIEW (shared)
====================================================== */
function sendCertificateFile(req, res, row) {
  const format = req.query.format === "docx" ? "docx" : "pdf";
  const inline = req.query.inline === "1" || req.query.inline === "true";

  let fileName =
    format === "docx"
      ? row.DocxFileName
      : row.PdfFileName || row.DocxFileName; // fall back to docx if pdf missing

  if (!fileName || !generatedFileExists(fileName)) {
    return res.status(404).json({
      message: "Certificate file not found on server. Please regenerate it from the admin panel.",
    });
  }

  const absPath = generatedFilePath(fileName);
  const ext = path.extname(fileName).toLowerCase();
  const niceName = `${row.CertificateNumber}${ext}`;

  const mime =
    ext === ".pdf"
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  res.setHeader("Content-Type", mime);
  res.setHeader(
    "Content-Disposition",
    `${inline ? "inline" : "attachment"}; filename="${niceName}"`
  );

  fs.createReadStream(absPath).pipe(res);
}

/* GET /api/admin/certificate/:id/download  (ADMIN) */
exports.downloadCertificateAdmin = async (req, res) => {
  try {
    const pool = await connectDB();
    const row = await fetchCertificateRow(pool, req.params.id);

    if (!row) {
      return res.status(404).json({ message: "Certificate not found" });
    }

    sendCertificateFile(req, res, row);
  } catch (err) {
    console.error("Certificate Download Error:", err);
    res.status(500).json({ message: err.message });
  }
};

/* ======================================================
   STUDENT SELF-SERVICE
====================================================== */

/* GET /api/students/certificates/my  (STUDENT) */
exports.getMyCertificates = async (req, res) => {
  try {
    const studentId = req.user?.StudentId;

    if (!studentId) {
      return res.status(403).json({ message: "No student profile linked to this account" });
    }

    const pool = await connectDB();

    const result = await pool
      .request()
      .input("studentId", studentId)
      .query(`
        SELECT * FROM dbo.StudentCertificate
        WHERE StudentId = @studentId AND Active = 1
        ORDER BY CreatedOn DESC
      `);

    res.json(result.recordset.map((row) => mapCertificate(row, req)));
  } catch (err) {
    console.error("My Certificates Error:", err);
    res.status(500).json({ message: err.message });
  }
};

/* GET /api/students/certificates/my/:id/download  (STUDENT — own only) */
exports.downloadMyCertificate = async (req, res) => {
  try {
    const studentId = req.user?.StudentId;

    if (!studentId) {
      return res.status(403).json({ message: "No student profile linked to this account" });
    }

    const pool = await connectDB();
    const row = await fetchCertificateRow(pool, req.params.id);

    if (!row) {
      return res.status(404).json({ message: "Certificate not found" });
    }

    // 🔐 Ownership enforced on the backend, not just the UI.
    if (Number(row.StudentId) !== Number(studentId)) {
      return res.status(403).json({ message: "You can only access your own certificates" });
    }

    sendCertificateFile(req, res, row);
  } catch (err) {
    console.error("My Certificate Download Error:", err);
    res.status(500).json({ message: err.message });
  }
};

/* ======================================================
   PUBLIC VERIFICATION
   GET /api/public/certificate/verify/:certificateNumber
====================================================== */
exports.verifyCertificate = async (req, res) => {
  try {
    const certificateNumber = String(req.params.certificateNumber || "")
      .trim()
      .toUpperCase();

    if (!certificateNumber) {
      return res.status(400).json({ valid: false, message: "Certificate number is required" });
    }

    const pool = await connectDB();

    const result = await pool
      .request()
      .input("certificateNumber", certificateNumber)
      .query(`
        SELECT TOP 1
          CertificateNumber,
          StudentName,
          RegistrationNumber,
          CourseName,
          CertificateType,
          Grade,
          IssueDate,
          CreatedOn,
          Status
        FROM dbo.StudentCertificate
        WHERE UPPER(CertificateNumber) = @certificateNumber AND Active = 1
      `);

    if (!result.recordset.length) {
      return res.status(404).json({
        valid: false,
        message: "No certificate found with this ID",
      });
    }

    const row = result.recordset[0];

    // ⚠️ Only expose what is already printed on the certificate —
    // no email, contact or other private student data.
    res.json({
      valid: row.Status === "Issued",
      message:
        row.Status === "Issued"
          ? "Certificate is valid"
          : `Certificate is ${String(row.Status).toLowerCase()}`,
      certificate: {
        CertificateNumber: row.CertificateNumber,
        StudentName: row.StudentName,
        RegistrationNumber: row.RegistrationNumber,
        CourseName: row.CourseName,
        CertificateType: row.CertificateType,
        Grade: row.Grade,
        IssueDate: row.IssueDate,
        GeneratedOn: row.CreatedOn,
        Status: row.Status,
      },
    });
  } catch (err) {
    console.error("Certificate Verify Error:", err);
    res.status(500).json({ valid: false, message: err.message });
  }
};
