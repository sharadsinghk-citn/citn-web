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
