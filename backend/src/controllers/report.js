/**
 * CITN Student Report – Selective Section PDF Generator
 *
 * Style: matches receiptController.js exactly — white background,
 * plain bordered boxes, Helvetica only, no colour fills.
 *
 * ?sections=registration | courses | marks | attendance | all (default)
 * For fees → /api/fees/receipt/history/:id  (receiptController)
 */

const PDFDocument = require("pdfkit");
const fs          = require("fs");
const path        = require("path");
const { connectDB } = require("../config/db");

const VALID_SECTIONS = ["all", "registration", "courses", "marks", "attendance"];

exports.generateStudentFullReportPDF = async (req, res) => {
  try {
    const { id }     = req.params;
    const rawSection = (req.query.sections || "all").toLowerCase().trim();
    const section    = VALID_SECTIONS.includes(rawSection) ? rawSection : "all";

    const pool = await connectDB();

    /* ── STUDENT ── */
    const studentRes = await pool.request()
      .input("id", id)
      .query("SELECT * FROM dbo.StudentRegistration WHERE StudentId=@id");

    if (!studentRes.recordset.length)
      return res.status(404).json({ message: "Student not found" });

    const student = studentRes.recordset[0];

    /* ── CONDITIONAL QUERIES ── */
    let courses = [], marks = [], attendance = [];

    const needCourses    = section === "all" || section === "courses";
    const needMarks      = section === "all" || section === "marks";
    const needAttendance = section === "all" || section === "attendance";

    if (needCourses) {
      const r = await pool.request().input("id", id).query(`
        SELECT mc.CourseName, mc.CourseDuration, mc.CourseFees
        FROM   dbo.StudentCourseMap scm
        JOIN   dbo.MasterCourse mc ON mc.CourseId = scm.CourseId
        WHERE  scm.StudentId = @id AND scm.Active = 1
      `);
      courses = r.recordset || [];
    }

    if (needMarks) {
      const r = await pool.request().input("id", id).query(`
        SELECT me.ExamName, mc.CourseName,
               smd.TheoryObtainMarks, smd.PracticaObtainMarks,
               smd.AssignmentObtainMarks, smd.VivaObtainMarks,
               smd.Percentage, smd.Grade, smd.ExamDate, smd.CheckedBy
        FROM   dbo.StudentMarksDetail smd
        LEFT JOIN dbo.MasterExam   me ON me.ExamId   = smd.ExamId
        LEFT JOIN dbo.MasterCourse mc ON mc.CourseId = smd.CourseId
        WHERE  smd.StudentId = @id
        ORDER  BY smd.ExamDate DESC
      `);
      marks = r.recordset || [];
    }

    if (needAttendance) {
      const r = await pool.request().input("id", id).query(
        "SELECT Checked FROM dbo.StudentAttendance WHERE StudentId = @id"
      );
      attendance = r.recordset || [];
    }

    /* ── IMAGES ── */
    const logoPath      = path.join(__dirname, "../assets/logo2.png");
    const defaultAvatar = path.join(__dirname, "../assets/avatar.png");
    let   photoPath     = fs.existsSync(defaultAvatar) ? defaultAvatar : null;

    if (student.ProfileImage) {
      const tryPath   = student.ProfileImage.replace(/^~\//, "");
      const candidate = path.resolve(path.join(__dirname, ".."), tryPath);
      if (fs.existsSync(candidate)) photoPath = candidate;
    }

    /* ── PDF INIT ── */
    const sectionLabel = section === "all" ? "Full_Report"
                       : section.charAt(0).toUpperCase() + section.slice(1);

    const doc = new PDFDocument({ size: "A4", margin: 25 });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename=Student_${sectionLabel}_${student.RegistrationNumber || id}.pdf`
    );
    doc.pipe(res);

    /* ════════════════════════════════════════════════════════════════════
       HELPERS  (same drawing primitives as receiptController)
    ════════════════════════════════════════════════════════════════════ */

    let y = 25;
    const L = 20;   // left margin
    const W = 555;  // content width

    /* horizontal rule */
    function hr(yy, x1 = L, x2 = L + W) {
      doc.moveTo(x1, yy).lineTo(x2, yy).stroke();
    }

    /* section heading — just bold text + underline, no fill */
    function sectionHeading(title) {
      ensurePage(30);
      doc.font("Helvetica-Bold").fontSize(11).text(title, L + 5, y);
      y += 14;
      hr(y);
      y += 8;
    }

    /* two-column label: value row */
    function labelValue(label, value, x, yy, colW) {
      doc.font("Helvetica-Bold").fontSize(9).text(label + ":", x, yy, { width: colW / 2 - 4, lineBreak: false });
      doc.font("Helvetica").fontSize(9).text(String(value || "-"), x + colW / 2, yy, { width: colW / 2, lineBreak: false });
    }

    /* table row — array of { text, width } */
    function tableRow(cells, rowH, bold = false) {
      let cx = L;
      cells.forEach(cell => {
        doc.rect(cx, y, cell.width, rowH).stroke();
        doc.font(bold ? "Helvetica-Bold" : "Helvetica")
           .fontSize(9)
           .text(String(cell.text ?? "-"), cx + 4, y + (rowH - 9) / 2,
                 { width: cell.width - 8, lineBreak: false, ellipsis: true });
        cx += cell.width;
      });
      y += rowH;
    }

    /* add page if needed */
    function ensurePage(needed) {
      if (y + needed > 800) {
        doc.addPage();
        y = 40;
        drawHeader();
      }
    }

    /* ── HEADER (same structure as receiptController) ── */
    function drawHeader() {
      doc.rect(L, y, W, 70).stroke();

      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, L + 10, y + 15, { width: 40 });
      }

      doc.font("Helvetica-Bold").fontSize(14)
         .text("CENTRE FOR INFORMATION TECHNOLOGY AND NETWORK",
               L + 60, y + 16, { width: W - 70, align: "center" });

      doc.font("Helvetica").fontSize(9)
         .text("Shop No 12/2, Main Road, Asola Fatehpur Beri, Chattarpur, Delhi - 110074",
               L + 60, y + 38, { width: W - 70, align: "center" });

      doc.font("Helvetica").fontSize(8)
         .text("Ph: 9911011767, 9716454793",
               L + 60, y + 52, { width: W - 70, align: "center" });

      y += 85;

      /* Report title */
      const titleMap = {
        registration: "STUDENT REGISTRATION DETAILS",
        courses:      "COURSES ENROLLED",
        marks:        "EXAM RESULTS",
        attendance:   "ATTENDANCE SUMMARY",
        all:          "STUDENT COMPLETE REPORT",
      };
      doc.font("Helvetica-Bold").fontSize(13)
         .text(titleMap[section] || "STUDENT REPORT", L, y, { width: W, align: "center" });
      y += 20;

      /* meta line */
      doc.font("Helvetica").fontSize(8)
         .text(`Reg No: ${student.RegistrationNumber || "-"}`, L + 5, y)
         .text(`Generated On: ${new Date().toLocaleDateString("en-IN")}`, L, y,
               { width: W - 5, align: "right" });
      y += 18;
      hr(y);
      y += 10;
    }

    /* ════ DRAW HEADER ════ */
    drawHeader();

    /* ════════════════════════════════════════════════════════════════════
       1. STUDENT INFO  — always shown, mimics registration form layout
    ════════════════════════════════════════════════════════════════════ */
    {
      const boxH = section === "registration" ? 200 : 110;
      ensurePage(boxH);

      doc.rect(L, y, W, boxH).stroke();

      /* photo box — top right, exactly like the registration form */
      const photoW = 60, photoH = 70;
      const photoX = L + W - photoW - 10;
      const photoY = y + 10;
      doc.rect(photoX, photoY, photoW, photoH).stroke();
      if (photoPath) {
        try { doc.image(photoPath, photoX, photoY, { width: photoW, height: photoH }); }
        catch (_) {
          doc.font("Helvetica").fontSize(7)
             .text("Photo", photoX, photoY + photoH / 2 - 4, { width: photoW, align: "center" });
        }
      } else {
        doc.font("Helvetica").fontSize(7)
           .text("Photo", photoX, photoY + photoH / 2 - 4, { width: photoW, align: "center" });
      }

      const textW = W - photoW - 30;
      let iy = y + 12;

      /* Name (large, like the form heading) */
      const fullName = `${student.StudentFirstName || ""} ${student.StudentLastName || ""}`.trim();
      doc.font("Helvetica-Bold").fontSize(13).text(fullName, L + 10, iy, { width: textW });
      iy += 18;

      if (section === "registration") {
        /* Full layout mirroring the CITN registration form */
        const fields = [
          ["Joining Date",       student.RegistrationDate ? new Date(student.RegistrationDate).toLocaleDateString("en-IN") : "-"],
          ["Course Title",       "-"],   /* populated from courses if needed */
          ["Father's Name",      student.FathersName  || "-"],
          ["Mother's Name",      student.MothersName  || "-"],
          ["Date of Birth",      student.Dob ? new Date(student.Dob).toLocaleDateString("en-IN") : "-"],
          ["Gender",             student.Gender       || "-"],
          ["Mobile Number",      student.ContactNo    || "-"],
          ["Residence No",       student.ResidenceNo  || "-"],
          ["E-mail",             student.EmailId      || "-"],
          ["Qualification",      student.Qualification || "-"],
          ["Aadhar No",          student.AadharNo     || "-"],
          ["Address",            student.Address      || "-"],
          ["Status",             student.Active ? "Active" : "Inactive"],
        ];

        const halfW = textW / 2 - 5;
        fields.forEach(([lbl, val], i) => {
          const col = i % 2;
          const fx  = L + 10 + col * (halfW + 10);
          const fy  = iy + Math.floor(i / 2) * 16;
          doc.font("Helvetica-Bold").fontSize(8).text(lbl + ":", fx, fy, { width: halfW / 2, lineBreak: false });
          doc.font("Helvetica").fontSize(8).text(String(val), fx + halfW / 2 + 2, fy, { width: halfW / 2, lineBreak: false, ellipsis: true });
        });

      } else {
        /* Compact 4-field summary for non-registration sections */
        const summaryFields = [
          ["Father's Name",  student.FathersName || "-"],
          ["Date of Birth",  student.Dob ? new Date(student.Dob).toLocaleDateString("en-IN") : "-"],
          ["Mobile",         student.ContactNo  || "-"],
          ["Address",        student.Address    || "-"],
        ];
        summaryFields.forEach(([lbl, val]) => {
          doc.font("Helvetica-Bold").fontSize(9).text(lbl + ":", L + 10, iy, { width: 90, lineBreak: false });
          doc.font("Helvetica").fontSize(9).text(String(val), L + 105, iy, { width: textW - 100, lineBreak: false, ellipsis: true });
          iy += 14;
        });
      }

      y += boxH + 15;
    }

    /* ════════════════════════════════════════════════════════════════════
       2. COURSES ENROLLED
    ════════════════════════════════════════════════════════════════════ */
    if (needCourses) {
      sectionHeading("COURSES ENROLLED");

      const cols = [
        { label: "#",                 width: 25  },
        { label: "Course Name",       width: 255 },
        { label: "Duration (months)", width: 130 },
        { label: "Fees (Rs.)",        width: 145 },
      ];

      tableRow(cols.map(c => ({ text: c.label, width: c.width })), 20, true);

      if (courses.length === 0) {
        ensurePage(20);
        doc.font("Helvetica").fontSize(9).text("No courses found.", L + 5, y);
        y += 18;
      } else {
        courses.forEach((c, i) => {
          ensurePage(20);
          tableRow([
            { text: i + 1,                                               width: cols[0].width },
            { text: c.CourseName,                                        width: cols[1].width },
            { text: c.CourseDuration || "-",                             width: cols[2].width },
            { text: Number(c.CourseFees || 0).toLocaleString("en-IN"),   width: cols[3].width },
          ], 20);
        });
      }
      y += 15;
    }

    /* ════════════════════════════════════════════════════════════════════
       3. EXAM RESULTS
    ════════════════════════════════════════════════════════════════════ */
    if (needMarks) {
      sectionHeading("EXAM RESULTS");

      if (marks.length === 0) {
        doc.font("Helvetica").fontSize(9).text("No exam records found.", L + 5, y);
        y += 18;
      } else {
        /* header row */
        const mCols = [
          { label: "Exam Name",    width: 140 },
          { label: "Course",       width: 130 },
          { label: "Theory",       width: 45  },
          { label: "Practical",    width: 50  },
          { label: "Assignment",   width: 60  },
          { label: "Viva",         width: 35  },
          { label: "Grade",        width: 35  },
          { label: "%",            width: 60  },
        ];
        ensurePage(20);
        tableRow(mCols.map(c => ({ text: c.label, width: c.width })), 20, true);

        marks.forEach(m => {
          ensurePage(20);
          tableRow([
            { text: m.ExamName    || "-",                                    width: mCols[0].width },
            { text: m.CourseName  || "-",                                    width: mCols[1].width },
            { text: m.TheoryObtainMarks     ?? "-",                          width: mCols[2].width },
            { text: m.PracticaObtainMarks   ?? "-",                          width: mCols[3].width },
            { text: m.AssignmentObtainMarks ?? "-",                          width: mCols[4].width },
            { text: m.VivaObtainMarks       ?? "-",                          width: mCols[5].width },
            { text: m.Grade || "-",                                          width: mCols[6].width },
            { text: parseFloat(m.Percentage || 0).toFixed(1) + "%",         width: mCols[7].width },
          ], 20);
        });

        /* exam date + checked-by detail below table */
        y += 6;
        marks.forEach(m => {
          ensurePage(14);
          doc.font("Helvetica").fontSize(8)
             .text(
               `${m.ExamName || "Exam"}  |  Date: ${m.ExamDate ? new Date(m.ExamDate).toLocaleDateString("en-IN") : "-"}  |  Checked By: ${m.CheckedBy || "-"}`,
               L + 5, y
             );
          y += 13;
        });
      }
      y += 10;
    }

    /* ════════════════════════════════════════════════════════════════════
       4. ATTENDANCE SUMMARY
    ════════════════════════════════════════════════════════════════════ */
    if (needAttendance) {
      sectionHeading("ATTENDANCE SUMMARY");

      const total   = attendance.length;
      const present = attendance.filter(a => a.Checked).length;
      const absent  = total - present;
      const pct     = total ? Math.round((present / total) * 100) : 0;

      ensurePage(22);
      tableRow([
        { text: "Total Classes", width: W / 4 },
        { text: "Present",       width: W / 4 },
        { text: "Absent",        width: W / 4 },
        { text: "Attendance %",  width: W / 4 },
      ], 20, true);

      ensurePage(22);
      tableRow([
        { text: total,     width: W / 4 },
        { text: present,   width: W / 4 },
        { text: absent,    width: W / 4 },
        { text: pct + "%", width: W / 4 },
      ], 22);

      y += 15;
    }

    /* ── FOR OFFICE USE (mirrors registration form bottom section) ── */
    if (section === "registration") {
      ensurePage(90);

      sectionHeading("FOR OFFICE USE ONLY");

      doc.rect(L, y, W, 70).stroke();

      doc.font("Helvetica-Bold").fontSize(9)
         .text("Registration No.:", L + 10, y + 10)
         .text("Date:", L + 280, y + 10)
         .text("Mode of Payment:", L + 10, y + 26)
         .text("Total Fee:", L + 280, y + 26)
         .text("Course Completed On:", L + 10, y + 42);

      doc.font("Helvetica").fontSize(9)
         .text(student.RegistrationNumber || "-",  L + 110, y + 10)
         .text(student.RegistrationDate ? new Date(student.RegistrationDate).toLocaleDateString("en-IN") : "-", L + 310, y + 10);

      y += 85;

      /* Signature line */
      ensurePage(40);
      doc.moveTo(L + 10,  y + 20).lineTo(L + 170, y + 20).stroke();
      doc.moveTo(L + 380, y + 20).lineTo(L + W - 10, y + 20).stroke();
      doc.font("Helvetica").fontSize(9)
         .text("Signature of Course Co-ordinator", L + 10,  y + 24)
         .text("Signature of Authority",           L + 380, y + 24);
      y += 45;
    }

    /* ── FOOTER ── */
    ensurePage(25);
    hr(y);
    y += 6;
    doc.font("Helvetica-Oblique").fontSize(7)
       .text(
         "This is a system generated document. For any queries please contact CITN Office.  |  Ph: 9911011767  |  www.citn.edu.in",
         L, y, { width: W, align: "center" }
       );

    doc.end();

  } catch (err) {
    console.error(err);
    if (!res.headersSent)
      res.status(500).json({ message: "Report generation failed" });
  }
};