// backend/src/utils/certificateFiles.js
//
// Shared helpers for rendering certificate documents (DOCX + PDF).
// Reuses the exact same template + placeholder conventions already
// used by adminController.previewCertificate so the generated output
// stays identical.

const path = require("path");
const fs = require("fs");
const PizZip = require("pizzip");
const Docxtemplater = require("docxtemplater");
const moment = require("moment");
const { exec } = require("child_process");

const TEMPLATES_DIR = path.join(__dirname, "../certificates/templates");
const GENERATED_DIR = path.join(__dirname, "../certificates/generated");

const CERTIFICATE_TYPES = [
  "basic",
  "account",
  "diploma",
  "diploma_with_image",
  "certificate_with_image",
];

const ALLOWED_GRADES = ["S", "A", "B", "C", "D", "E", "F"];

function toCaps(value) {
  return value ? String(value).toUpperCase() : "";
}

function templateFileForType(type) {
  let templateFile = "certificate_template.docx";
  if (type === "account") templateFile = "accountcert_template.docx";
  if (type === "diploma") templateFile = "diploma_template.docx";
  if (type === "diploma_with_image") templateFile = "diploma_template_image.docx";
  if (type === "certificate_with_image") templateFile = "certificate_template_image.docx";
  return templateFile;
}

function generatedFilePath(fileName) {
  return path.join(GENERATED_DIR, fileName);
}

function generatedFileExists(fileName) {
  if (!fileName) return false;
  try {
    return fs.existsSync(generatedFilePath(fileName));
  } catch {
    return false;
  }
}

/**
 * Renders certificate DOCX (and best-effort PDF) files on disk.
 *
 * @returns {Promise<{docxFileName: string, pdfFileName: string|null}>}
 */
async function renderCertificateDocuments({
  studentName,
  fathersName,
  registrationNumber,
  courseName,
  courseDuration,
  grade,
  dateOfJoining,
  completionDate,
  issueDate,
  type,
}) {
  const templatePath = path.join(TEMPLATES_DIR, templateFileForType(type));

  if (!fs.existsSync(templatePath)) {
    const err = new Error("Certificate template not found");
    err.statusCode = 400;
    throw err;
  }

  const content = fs.readFileSync(templatePath, "binary");
  const zip = new PizZip(content);
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
  });

  doc.render({
    NAME: toCaps(studentName),
    FATHERS_NAME: toCaps(fathersName),
    SELECTED_COURSE: toCaps(courseName),
    GRADE: toCaps(grade),
    REG_NUM: toCaps(registrationNumber),
    COURSE_DUR: toCaps(courseDuration || "N/A"),
    DATE_OF_JOINING: dateOfJoining
      ? moment(dateOfJoining).format("DD-MM-YYYY")
      : "",
    COMPLETE_DATE: completionDate
      ? moment(completionDate).format("DD-MM-YYYY")
      : "",
    CURRENT_DATE: issueDate
      ? moment(issueDate).format("DD-MM-YYYY")
      : moment().format("DD-MM-YYYY"),
    CERTIFICATE_TYPE: toCaps(type),
  });

  const docxBuffer = doc.getZip().generate({ type: "nodebuffer" });

  if (!fs.existsSync(GENERATED_DIR)) {
    fs.mkdirSync(GENERATED_DIR, { recursive: true });
  }

  const timestamp = Date.now();
  const safeReg = toCaps(registrationNumber).replace(/[^A-Z0-9_-]/g, "_");

  const docxFileName = `certificate_${safeReg}_${timestamp}.docx`;
  const pdfFileName = `certificate_${safeReg}_${timestamp}.pdf`;

  const savedDocx = generatedFilePath(docxFileName);
  const savedPdf = generatedFilePath(pdfFileName);

  fs.writeFileSync(savedDocx, docxBuffer);

  // -------- PDF CONVERSION (best-effort) --------
  // Uses the same python script as the existing preview flow.
  // If conversion fails (e.g. converter unavailable) we still keep
  // the DOCX and the persistent record — the PDF can be produced
  // again later from the stored DOCX.
  const pythonScript = path.join(__dirname, "../scripts/convert.py");

  const pdfOk = await new Promise((resolve) => {
    exec(
      `python "${pythonScript}" "${savedDocx}" "${savedPdf}"`,
      (error, stdout, stderr) => {
        if (error) {
          console.error("Certificate PDF conversion failed:", stderr || error.message);
          resolve(false);
        } else {
          resolve(true);
        }
      }
    );
  });

  return {
    docxFileName,
    pdfFileName: pdfOk && fs.existsSync(savedPdf) ? pdfFileName : null,
  };
}

module.exports = {
  CERTIFICATE_TYPES,
  ALLOWED_GRADES,
  GENERATED_DIR,
  renderCertificateDocuments,
  generatedFilePath,
  generatedFileExists,
};
