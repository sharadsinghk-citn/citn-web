// backend/src/utils/certificateFiles.js
//
// Certificate rendering helpers.
//
// INVARIANT: one certificate => ONE persistent PDF.
//
// The DOCX produced by docxtemplater is only an intermediate artifact
// required by the DOCX->PDF conversion step. It is written to the OS
// temp directory and deleted immediately after conversion. It is never
// stored in the certificates directory and never referenced in the
// database. The conversion script also deletes its own intermediate
// _temp.pdf, so the only file that ever lands in permanent storage is
// the canonical final PDF.

const path = require("path");
const fs = require("fs");
const os = require("os");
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

// Certificate types whose DOCX template includes the designed background
// image. The plain templates (basic/account/diploma) have no background.
// Students are only shown the certificates with a background.
const IMAGE_CERTIFICATE_TYPES = CERTIFICATE_TYPES.filter((t) =>
  t.includes("with_image")
);

function isImageCertificateType(type) {
  return IMAGE_CERTIFICATE_TYPES.includes(String(type || ""));
}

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
 * Best-effort file removal. Returns true if the file no longer exists
 * afterwards (either it was deleted or it was never there). Missing
 * files are expected and treated as success so that deletion of a
 * certificate never fails just because its PDF was already removed
 * from disk.
 */
function removeFileQuiet(absPath) {
  if (!absPath) return true;
  try {
    if (fs.existsSync(absPath)) fs.unlinkSync(absPath);
    return true;
  } catch (err) {
    console.error("Failed to remove file", absPath, err.message);
    return !fs.existsSync(absPath);
  }
}

/**
 * Moves a file, working across different drives/volumes (EXDEV).
 *
 * `fs.renameSync` fails with EXDEV ("cross-device link not permitted")
 * when the source temp folder and the destination storage folder are on
 * different drives — e.g. OS temp on C:\ and the app on E:\. On that
 * path we fall back to copy-then-delete and verify the destination.
 */
function moveFileSync(src, dest) {
  try {
    fs.renameSync(src, dest);
  } catch (err) {
    if (err && (err.code === "EXDEV" || err.code === "EPERM" || err.code === "EACCES")) {
      // Cross-volume (or locked) move — copy across, then remove source.
      fs.copyFileSync(src, dest);
      removeFileQuiet(src);
    } else {
      throw err;
    }
  }

  if (!fs.existsSync(dest) || fs.statSync(dest).size === 0) {
    throw new Error("Failed to move generated PDF into storage (destination missing or empty)");
  }
}

/**
 * Renders the certificate and persists EXACTLY ONE file: the final PDF.
 *
 * @returns {Promise<{ pdfFileName: string, pdfPath: string }>}
 * @throws if the template is missing or the PDF could not be produced.
 */
async function renderCertificatePdf({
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
  const safeReg = toCaps(registrationNumber).replace(/[^A-Z0-9_-]/g, "_") || "STUDENT";

  const pdfFileName = `certificate_${safeReg}_${timestamp}.pdf`;
  const finalPdfPath = generatedFilePath(pdfFileName);

  // Intermediate DOCX lives in the OS temp dir, never in permanent
  // storage, and is removed in the finally block below.
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "certgen-"));
  const tmpDocx = path.join(tmpDir, `certificate_${timestamp}.docx`);
  const tmpPdf = path.join(tmpDir, `certificate_${timestamp}.pdf`);
  fs.writeFileSync(tmpDocx, docxBuffer);

  const pythonScript = path.join(__dirname, "../scripts/convert.py");
  // Overridable for environments where the interpreter is named
  // differently (e.g. "python3"); defaults to "python".
  const pythonBin = process.env.PYTHON_BIN || "python";

  try {
    const converted = await new Promise((resolve) => {
      exec(
        `"${pythonBin}" "${pythonScript}" "${tmpDocx}" "${tmpPdf}"`,
        (error, _stdout, stderr) => {
          if (error) {
            console.error("Certificate PDF conversion failed:", stderr || error.message);
            resolve(false);
          } else {
            resolve(true);
          }
        }
      );
    });

    if (!converted || !fs.existsSync(tmpPdf)) {
      throw new Error(
        "PDF could not be generated (conversion failed). No certificate was saved."
      );
    }

    // Move the canonical PDF into permanent storage. Cross-device
    // safe: the OS temp dir (often C:\) and storage (e.g. E:\) may be
    // on different drives, where a plain rename fails with EXDEV.
    moveFileSync(tmpPdf, finalPdfPath);
  } finally {
    // Always clean up the temporary working directory (DOCX + any
    // leftover conversion artifacts).
    removeFileQuiet(tmpPdf);
    removeFileQuiet(tmpDocx);
    try {
      if (fs.existsSync(tmpDir)) fs.rmdirSync(tmpDir);
    } catch {
      /* directory cleanup is best-effort */
    }
  }

  return { pdfFileName, pdfPath: finalPdfPath };
}

/**
 * Removes a persisted certificate PDF by its stored file name. Missing
 * files are not an error. Throws only if an existing file could not be
 * deleted (real I/O failure), so callers can avoid reporting success
 * when storage cleanup genuinely failed.
 */
function removeGeneratedCertificate(fileName) {
  if (!fileName) return true;
  const absPath = generatedFilePath(fileName);
  if (!fs.existsSync(absPath)) {
    console.log("Certificate file already missing on disk:", fileName);
    return true;
  }
  try {
    fs.unlinkSync(absPath);
    return true;
  } catch (err) {
    console.error("Failed to delete certificate file", fileName, err.message);
    return false;
  }
}

module.exports = {
  CERTIFICATE_TYPES,
  ALLOWED_GRADES,
  IMAGE_CERTIFICATE_TYPES,
  isImageCertificateType,
  GENERATED_DIR,
  renderCertificatePdf,
  generatedFilePath,
  generatedFileExists,
  removeGeneratedCertificate,
  removeFileQuiet,
  moveFileSync,
};