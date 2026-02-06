const PDFDocument = require("pdfkit");
const fs = require("fs");
const path = require("path");
const { connectDB } = require("../config/db");

exports.generateReceiptPDF = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("id", id)
      .query(`
        SELECT 
          scf.*,
          mc.CourseName,
          mc.CourseDuration,
          sr.StudentFirstName,
          sr.StudentLastName,
          sr.RegistrationNumber,
          sr.FathersName,
          sr.ContactNo
        FROM StudentCourseFees scf
        JOIN MasterCourse mc ON scf.CourseId = mc.CourseId
        JOIN StudentRegistration sr ON scf.StudentId = sr.StudentId
        WHERE scf.StudentCourseFeesId = @id
      `);

    if (!result.recordset.length) {
      return res.status(404).json({ message: "Receipt not found" });
    }

    const p = result.recordset[0];
  const receiptDateObj = new Date(p.ReceivedDate);

    const receiptDate = new Date(p.ReceivedDate).toLocaleDateString("en-IN");
const yearLast3 = receiptDateObj
  .getFullYear()
  .toString()
  .slice(-3);
    const receiptNo = `CITN/${yearLast3}/${p.StudentCourseFeesId}`;
    const netAmount = (p.CourseFees || 0) - (p.Discount || 0);

    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 20
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename=Receipt_${receiptNo}.pdf`);
    doc.pipe(res);

    const logoPath = path.join(__dirname, "../assets/logo2.png");

    const drawCopy = (x, title) => {
      const width = 380;
      const startY = 20;
      let y = startY;

      /* OUTER RECEIPT BOX */
      doc.rect(x, startY, width, 520).stroke();

      /* HEADER BOX */
      const headerHeight = 55;
      doc.rect(x, y, width, headerHeight).stroke();

      if (fs.existsSync(logoPath)) {
        doc.image(logoPath, x + 10, y + 12, { width: 30 });
      }

      doc.font("Helvetica-Bold").fontSize(12)
        .text(
          "CENTER FOR INFORMATION TECHNOLOGY AND NETWORK",
          x + 50,
          y + 14,
          { width: width - 60 }
        );

      doc.font("Helvetica").fontSize(8)
        .text(
          "Shop No 12/2, Main Road, Asola Fatehpur Beri, Chattarpur, Delhi - 110074",
          x + 50,
          y + 42,
          { width: width - 60 }
        );

      y += headerHeight + 10;

      /* COPY TITLE */
      doc.font("Helvetica-Bold").fontSize(13)
        .text(title.toUpperCase(), x, y, { width, align: "center" });

      y += 20;

      /* RECEIPT INFO */
      doc.font("Helvetica").fontSize(9)
        .text(`Receipt No: ${receiptNo}`, x + 10, y)
        .text(`Date: ${receiptDate}`, x + width - 120, y);

      y += 18;

      /* STUDENT + COURSE BOXES */
      const boxHeight = 70;

      doc.rect(x + 10, y, 175, boxHeight).stroke();
      doc.rect(x + 195, y, 175, boxHeight).stroke();

      doc.font("Helvetica-Bold").fontSize(9)
        .text("STUDENT DETAILS", x + 15, y + 5);

      doc.font("Helvetica").fontSize(9)
        .text(`Name: ${p.StudentFirstName} ${p.StudentLastName || ""}`, x + 15, y + 18, { width: 165 })
        .text(`Reg No: ${p.RegistrationNumber}`, x + 15, y + 32)
        .text(`Father: ${p.FathersName || "-"}`, x + 15, y + 46)
        .text(`Contact: ${p.ContactNo || "-"}`, x + 15, y + 60);

      doc.font("Helvetica-Bold").fontSize(9)
        .text("COURSE DETAILS", x + 200, y + 5);

      doc.font("Helvetica").fontSize(9)
        .text(`Course: ${p.CourseName}`, x + 200, y + 18, { width: 165 })
        .text(`Course Fees: Rs ${p.CourseFees}`, x + 200, y + 52);

      y += boxHeight + 15;

      /* INSTALLMENT DETAILS */
      doc.font("Helvetica-Bold").fontSize(10)
        .text("INSTALLMENT DETAILS", x + 10, y);

      y += 12;

      const tableX = x + 10;
      const tableW = width - 20;
      const col1 = 150;
      const rowH = 20;

      const rows = [
        ["Installment No", p.InstallmentNo],
        ["Amount Paid", `Rs ${p.CourseFees}`],
        ...(p.Discount > 0 ? [["Discount", `Rs ${p.Discount}`]] : []),
        ["Net Amount", `Rs ${netAmount}`],
        ["Payment Mode", p.ModeofPayment],
        ["Payment Date", receiptDate],
        ["Received By", p.RecievedBy || "-"]
      ];

      rows.forEach(([label, value]) => {
        doc.rect(tableX, y, col1, rowH).stroke();
        doc.rect(tableX + col1, y, tableW - col1, rowH).stroke();

        doc.font("Helvetica-Bold").fontSize(9)
          .text(label, tableX + 5, y + 6);

        doc.font("Helvetica").fontSize(9)
          .text(value, tableX + col1 + 5, y + 6, { width: tableW - col1 - 10 });

        y += rowH;
      });

      y += 15;


const footerY = startY + 520 - 55;

 /* SIGNATURE (ABOVE DISCLAIMER) */
const signY = footerY;

doc.moveTo(x + width - 150, signY)
  .lineTo(x + width - 30, signY)
  .stroke();

doc.font("Helvetica-Bold").fontSize(9)
  .text("Authorized Signatory", x + width - 145, signY + 5);

/* DISCLAIMER (BOTTOM CENTER) */
doc.font("Helvetica-Oblique").fontSize(7)
  .text(
    "For any queries, please contact CITN Administration:\nPhone: +91 9911011767 | Email: info@citn.edu.in | Website: www.citn.edu.in",
    x + 10,
    signY + 25,   // below signature
    {
      width: width - 20,
      align: "center"
    }
  );


      y += 35;
    };

    drawCopy(30, "Student Copy");
    drawCopy(430, "Office Copy");

    doc.end();

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "PDF generation failed" });
  }
};
exports.generateFullHistoryReceiptPDF = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await connectDB();

    /* ================= FETCH DATA ================= */

    const studentRes = await pool.request()
      .input("id", id)
      .query("SELECT * FROM StudentRegistration WHERE StudentId=@id");

    if (!studentRes.recordset.length) {
      return res.status(404).json({ message: "Student not found" });
    }

    const student = studentRes.recordset[0];

    const payRes = await pool.request()
      .input("id", id)
      .query(`
        SELECT 
          scf.*,
          mc.CourseName
        FROM StudentCourseFees scf
        JOIN MasterCourse mc ON scf.CourseId = mc.CourseId
        WHERE scf.StudentId=@id AND scf.Active=1
        ORDER BY scf.ReceivedDate ASC
      `);

    if (!payRes.recordset.length) {
      return res.status(404).json({ message: "No payments found" });
    }

    const payments = payRes.recordset;

    /* ================= CALCULATE ================= */

    let totalPaid = 0;

    payments.forEach(p => {
      totalPaid += (p.CourseFees || 0) - (p.Discount || 0);
    });

    /* ================= PDF ================= */

    const doc = new PDFDocument({
      size: "A4",
      margin: 25
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "inline; filename=Fee_History.pdf");

    doc.pipe(res);

    /* ================= PATHS ================= */

    const logoPath = path.join(__dirname, "../assets/logo2.png");

    const photoBasePath = path.join(
      __dirname,
      "../images/UserProfileImages/ThumbImages"
    );

    const defaultPhoto = path.join(
      __dirname,
      "../assets/avatar.png" // 👉 optional default image
    );

    let photoPath = null;

    if (student.ProfileImage) {
      const fileName = path.basename(student.ProfileImage);

      const fullPath = path.join(photoBasePath, fileName);

      if (fs.existsSync(fullPath)) {
        photoPath = fullPath;
      }
    }

    // fallback
    if (!photoPath && fs.existsSync(defaultPhoto)) {
      photoPath = defaultPhoto;
    }

    /* ================= DRAW ================= */

    let y = 25;

    /* OUTER BOX */
    doc.rect(20, 20, 555, 800).stroke();

    /* HEADER */
    doc.rect(20, y, 555, 70).stroke();

    if (fs.existsSync(logoPath)) {
      doc.image(logoPath, 30, y + 15, { width: 40 });
    }

    doc
      .font("Helvetica-Bold")
      .fontSize(16)
      .text(
        "CENTER FOR INFORMATION TECHNOLOGY AND NETWORK",
        90,
        y + 18,
        { width: 470, align: "center" }
      );

    doc
      .fontSize(9)
      .font("Helvetica")
      .text(
        "Shop No 12/2, Main Road, Asola Fatehpur Beri, Chattarpur, Delhi - 110074",
        90,
        y + 45,
        { width: 470, align: "center" }
      );

    y += 85;

    /* TITLE */

    doc
      .font("Helvetica-Bold")
      .fontSize(14)
      .text("STUDENT FEE HISTORY", 20, y, {
        width: 555,
        align: "center"
      });

    y += 25;

    /* STUDENT BOX */

    const boxH = 95;

    doc.rect(30, y, 255, boxH).stroke();
    doc.rect(305, y, 255, boxH).stroke();

    /* PHOTO */

    if (photoPath) {
      doc.image(photoPath, 35, y + 25, {
        width: 50,
        height: 50,
        fit: [50, 50],
        align: "center"
      });
    }

    doc.font("Helvetica-Bold").fontSize(10)
      .text("STUDENT DETAILS", 95, y + 5);

    doc.font("Helvetica").fontSize(9)
      .text(
        `Name: ${student.StudentFirstName} ${student.StudentLastName || ""}`,
        95,
        y + 22,
        { width: 180 }
      )
      .text(`Reg No: ${student.RegistrationNumber}`, 95, y + 38)
      .text(`Mobile: ${student.ContactNo || "-"}`, 95, y + 54)
      .text(`Address: ${student.Address || "-"}`, 95, y + 70, { width: 180 });

    /* SUMMARY */

    doc.font("Helvetica-Bold").fontSize(10)
      .text("SUMMARY", 315, y + 5);

    doc.font("Helvetica").fontSize(9)
      .text(`Total Installments: ${payments.length}`, 315, y + 25)
      .text(`Total Paid: ₹ ${totalPaid.toLocaleString("en-IN")}`, 315, y + 45)
      .text(`Generated On: ${new Date().toLocaleDateString("en-IN")}`, 315, y + 65);

    y += boxH + 25;

    /* TABLE HEADER */

    doc.font("Helvetica-Bold").fontSize(10);

    const colX = [30, 75, 150, 320, 385, 455];
    const rowH = 22;

    doc.rect(30, y, 530, rowH).stroke();

    const headers = ["Inst", "Date", "Course Name", "Paid", "Disc", "Mode"];

    headers.forEach((h, i) => {
      doc.text(h, colX[i] + 2, y + 6);
    });

    y += rowH;

    /* TABLE ROWS */

    doc.font("Helvetica").fontSize(9);

    payments.forEach((p) => {

      if (y > 760) {
        doc.addPage();
        y = 40;

        doc.rect(30, y, 530, rowH).stroke();

        headers.forEach((h, i) => {
          doc.text(h, colX[i] + 2, y + 6);
        });

        y += rowH;
      }

      doc.rect(30, y, 530, rowH).stroke();

      doc.text(p.InstallmentNo || "-", colX[0] + 2, y + 6);

      doc.text(
        p.ReceivedDate
          ? new Date(p.ReceivedDate).toLocaleDateString("en-IN")
          : "-",
        colX[1] + 2,
        y + 6
      );

      doc.text(
        p.CourseName || "-",
        colX[2] + 2,
        y + 5,
        {
          width: 160,
          ellipsis: true
        }
      );

      doc.text(p.CourseFees || 0, colX[3] + 2, y + 6);

      doc.text(p.Discount || 0, colX[4] + 2, y + 6);

      doc.text(p.ModeofPayment || "-", colX[5] + 2, y + 6);

      y += rowH;
    });

    y += 20;

    /* TOTAL */

    doc.rect(30, y, 530, 35).stroke();

    doc.font("Helvetica-Bold").fontSize(11);

    doc.text(
      `TOTAL PAID : ${totalPaid.toLocaleString("en-IN")}`,
      10,
      y + 10,
      { width: 530, align: "right" }
    );

    y += 55;

    /* FOOTER */

    doc.fontSize(8).font("Helvetica-Oblique");

    doc.text(
      "This is a system generated receipt. For any queries please contact CITN Office.",
      30,
      y,
      {
        width: 530,
        align: "center"
      }
    );

    doc.end();

  } catch (err) {
    console.error("History Receipt Error:", err);

    res.status(500).json({
      message: "History receipt failed"
    });
  }
};
