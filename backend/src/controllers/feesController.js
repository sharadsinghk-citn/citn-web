// backend/src/controllers/feescontroller.js
const path = require("path");
const fs = require("fs");
const { connectDB } = require("../config/db");


exports.getEarningsByPeriod = async (req, res) => {
  try {
    const { period } = req.params; // 'monthly' or 'yearly'
    const pool = await connectDB();

    let query = '';
    if (period === 'monthly') {
      query = `
        SELECT 
          YEAR(ReceivedDate) as year,
          MONTH(ReceivedDate) as month,
          SUM(CourseFees - ISNULL(Discount,0)) as amount,
          COUNT(*) as transactions
        FROM StudentCourseFees
        WHERE Active=1
        GROUP BY YEAR(ReceivedDate), MONTH(ReceivedDate)
        ORDER BY year DESC, month DESC
      `;
    } else {
      query = `
        SELECT 
          YEAR(ReceivedDate) as year,
          SUM(CourseFees - ISNULL(Discount,0)) as amount,
          COUNT(*) as transactions
        FROM StudentCourseFees
        WHERE Active=1
        GROUP BY YEAR(ReceivedDate)
        ORDER BY year DESC
      `;
    }

    const result = await pool.request().query(query);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getCurrentMonthPendingFees = async (req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        s.StudentId,
        s.StudentFirstName + ' ' + ISNULL(s.StudentLastName,'') AS StudentName,
        mc.CourseName,
        sc.TotalFee,
        ISNULL(SUM(scf.CourseFees - ISNULL(scf.Discount,0)), 0) AS PaidAmount,
        (sc.TotalFee - ISNULL(SUM(scf.CourseFees - ISNULL(scf.Discount,0)), 0)) AS PendingAmount
      FROM StudentCourse sc
      JOIN StudentRegistration s ON s.StudentId = sc.StudentId
      JOIN MasterCourse mc ON mc.CourseId = sc.CourseId
      LEFT JOIN StudentCourseFees scf
        ON sc.StudentId = scf.StudentId
       AND sc.CourseId = scf.CourseId
       AND scf.Active = 1
      WHERE sc.Active = 1
        AND sc.CourseCompleted IS NULL
      GROUP BY
        s.StudentId,
        s.StudentFirstName,
        s.StudentLastName,
        mc.CourseName,
        sc.TotalFee
      HAVING
        (sc.TotalFee - ISNULL(SUM(scf.CourseFees - ISNULL(scf.Discount,0)), 0)) > 0
      ORDER BY PendingAmount DESC
    `);

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};



exports.getStudentFees = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.role === "student" ? req.user.StudentId : req.params.id;

    const result = await pool.request()
      .input("sid", studentId)
      .query("SELECT * FROM dbo.StudentCourse WHERE StudentId=@sid AND Active=1");

    if (!result.recordset.length) {
      return res.status(404).json({ message: "No fees record found" });
    }

    res.json({ count: result.recordset.length, fees: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getTotalEarnings = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query("SELECT SUM(CourseFees - ISNULL(Discount,0)) as total FROM dbo.StudentCourseFees");
    res.json({ totalEarnings: result.recordset[0].total || 0 });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

exports.getPendingFeesByMonth = async (req, res) => {
  try {
    const pool = await connectDB();
    const { month, year } = req.params;

    const result = await pool.request()
      .input("m", month)
      .input("y", year)
      .query("SELECT * FROM dbo.StudentCourse WHERE MONTH(CreatedOn)=@m AND YEAR(CreatedOn)=@y AND CourseCompleted IS NULL");

    res.json(result.recordset);
  } catch (err) { res.status(500).json({ message: err.message }); }
};


// Fee payment add karna (Admin only)
exports.addFeePayment = async (req, res) => {
  try {
    const pool = await connectDB();
    const { studentId, courseId } = req.params;

    const {
      CourseFees,
      Discount,
      ModeofPayment,
      ChequeNo,
      RecievedBy,
      InstallmentNo,
      PaymentDate, // ✅ FRONTEND SE AAYEGI
    } = req.body;

    if (!CourseFees || !ModeofPayment) {
      return res
        .status(400)
        .json({ message: "CourseFees & ModeofPayment required" });
    }

    /* ===== DATE HANDLE ===== */
    let finalDate = PaymentDate
      ? new Date(PaymentDate)
      : new Date();

    if (isNaN(finalDate.getTime())) {
      finalDate = new Date();
    }

    /* ===== INSERT ===== */

    await pool
      .request()
      .input("sid", studentId)
      .input("cid", courseId)
      .input("fee", CourseFees)
      .input("disc", Discount || 0)
      .input("mode", ModeofPayment)
      .input("cheque", ChequeNo || null)
      .input("by", RecievedBy || req.user?.UserName || "Admin")
      .input("inst", InstallmentNo || 1)
      .input("date", finalDate) // ✅ NOW DEFINED
      .query(`
        INSERT INTO dbo.StudentCourseFees
        (
          StudentId,
          CourseId,
          CourseFees,
          Discount,
          ModeofPayment,
          ChequeNo,
          RecievedBy,
          InstallmentNo,
          ReceivedDate,
          Active
        )
        VALUES
        (
          @sid,
          @cid,
          @fee,
          @disc,
          @mode,
          @cheque,
          @by,
          @inst,
          @date,
          1
        )
      `);

    res.json({
      success: true,
      message: "Payment Added Successfully",
      studentId,
      courseId,
      date: finalDate,
    });

  } catch (err) {
    console.error("Add Fee Error:", err);

    res.status(500).json({
      success: false,
      message: "Failed to add payment",
      error: err.message,
    });
  }
};


/// Update fee payment (Admin only)
exports.updateFeePayment = async (req, res) => {
  try {
    const { id } = req.params;

    let {
      CourseFees,
      Discount,
      ModeofPayment,
      ChequeNo,
      RecievedBy,
      ReceivedDate,
    } = req.body;

    /* ================= SANITIZE ================= */

    CourseFees = parseFloat(CourseFees);
    Discount = parseFloat(Discount);

    if (isNaN(CourseFees)) CourseFees = 0;
    if (isNaN(Discount)) Discount = 0;

    ModeofPayment = ModeofPayment || "Cash";
    RecievedBy = RecievedBy || "";
    ChequeNo = ChequeNo || null;

    let finalDate = ReceivedDate
      ? new Date(ReceivedDate)
      : new Date();

    if (isNaN(finalDate.getTime())) {
      finalDate = new Date();
    }

    const pool = await connectDB();

    /* ================= GET OLD INSTALLMENT ================= */

    const check = await pool.request()
      .input("id", id)
      .query(`
        SELECT InstallmentNo
        FROM StudentCourseFees
        WHERE StudentCourseFeesId = @id
      `);

    if (!check.recordset.length) {
      return res.status(404).json({ message: "Payment not found" });
    }

    const oldInstallmentNo = check.recordset[0].InstallmentNo;

    /* ================= UPDATE ================= */

    await pool.request()
      .input("id", id)
      .input("fee", CourseFees)
      .input("disc", Discount)
      .input("mode", ModeofPayment)
      .input("cheque", ChequeNo)
      .input("by", RecievedBy)
      .input("inst", oldInstallmentNo) // 🔒 LOCKED
      .input("date", finalDate)
      .query(`
        UPDATE StudentCourseFees SET
          CourseFees = @fee,
          Discount = @disc,
          ModeofPayment = @mode,
          ChequeNo = @cheque,
          RecievedBy = @by,
          InstallmentNo = @inst,
          ReceivedDate = @date
        WHERE StudentCourseFeesId = @id
      `);

    res.json({
      success: true,
      message: "Payment updated successfully",
    });

  } catch (err) {
    console.error("Update fee error:", err);

    res.status(500).json({
      success: false,
      message: "Failed to update payment",
      error: err.message,
    });
  }
};

// Fee status check karna (Admin + Student)
exports.checkFeeStatus = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.role === "student" ? req.user.StudentId : req.params.id;

    const result = await pool.request()
      .input("sid", studentId)
      .query(`
        SELECT 
          sc.StudentId,
          sc.CourseId,
          sc.TotalFee,
          SUM(ISNULL(scf.CourseFees,0) - ISNULL(scf.Discount,0)) as PaidAmount,
          CASE 
            WHEN SUM(ISNULL(scf.CourseFees,0) - ISNULL(scf.Discount,0)) >= sc.TotalFee 
            THEN 'PAID' ELSE 'PENDING'
          END as FeeStatus,
          (sc.TotalFee - SUM(ISNULL(scf.CourseFees,0) - ISNULL(scf.Discount,0))) as PendingAmount
        FROM dbo.StudentCourse sc
        LEFT JOIN dbo.StudentCourseFees scf 
          ON sc.StudentId = scf.StudentId AND sc.CourseId = scf.CourseId AND scf.Active=1
        WHERE sc.StudentId=@sid AND sc.Active=1
        GROUP BY sc.StudentId, sc.CourseId, sc.TotalFee;
      `);

    if (!result.recordset.length) {
      return res.status(404).json({ message: "No fee status found" });
    }

    const record = result.recordset[0];

    // last installment
    const inst = await pool.request()
      .input("sid", studentId)
      .query(`
        SELECT TOP 1 InstallmentNo FROM dbo.StudentCourseFees 
        WHERE StudentId=@sid AND Active=1 ORDER BY InstallmentNo DESC
      `);

    const lastInstallment = inst.recordset[0]?.InstallmentNo || 0;

    res.json({
      ...record,
      isPending: record.FeeStatus === "PENDING",
      pendingAmount: record.PendingAmount > 0 ? record.PendingAmount : 0,
      nextInstallmentNo: lastInstallment + 1
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Installment history (Admin + Student)
exports.getInstallmentHistory = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.user.role === "student" ? req.user.StudentId : req.params.id;

    const result = await pool.request()
      .input("sid", studentId)
      .query(`
        SELECT 
          scf.StudentCourseFeesId,
          scf.CourseId,
          scf.CourseFees,
          scf.Discount,
          scf.ModeofPayment,
          scf.ChequeNo,
          scf.RecievedBy,
          scf.ReceivedDate,
          scf.InstallmentNo,
          mc.CourseName,
          mc.CourseDuration
        FROM dbo.StudentCourseFees scf
        JOIN dbo.MasterCourse mc ON scf.CourseId = mc.CourseId
        WHERE scf.StudentId = @sid AND scf.Active=1
        ORDER BY scf.InstallmentNo ASC
      `);

    if (!result.recordset.length) {
      return res.status(404).json({ message: "No installment history found" });
    }

    res.json({ count: result.recordset.length, installments: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Last receipt download (Admin + Student)
exports.getLastReceipt = async (req, res) => {
  try {
    const studentId = req.user.role === "student" ? req.user.StudentId : req.params.id;
    const fileName = `receipt_${studentId}.docx`;
    const filePath = path.join(receiptDir, fileName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: "Receipt file missing on server" });
    }

    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getInstallmentSummary = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("id", id)
      .query(`
        SELECT 
          StudentId,
          SUM(CourseFees) as TotalPaid,
          MAX(ReceivedDate) as LastPaymentDate
        FROM dbo.StudentCourseFees
        WHERE StudentId=@id AND Active=1
        GROUP BY StudentId
      `);

    const paid = result.recordset[0]?.TotalPaid || 0;
    const lastDate = result.recordset[0]?.LastPaymentDate || null;

    const courseResult = await pool.request().input("id", id)
      .query("SELECT SUM(TotalFee) as total FROM dbo.StudentCourse WHERE StudentId=@id");

    const totalFee = courseResult.recordset[0]?.total || 0;
    const pending = totalFee - paid;

    res.json({
      StudentId: id,
      TotalFee: totalFee,
      TotalPaid: paid,
      PendingFee: pending > 0 ? pending : 0,
      LastPaymentDate: lastDate
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getInstallmentByCourse = async (req, res) => {
  try {
    const { id, courseId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("id", id)
      .input("cid", courseId)
      .query(`
        SELECT 
          scf.InstallmentNo,
          scf.CourseFees,
          scf.Discount,
          scf.ModeofPayment,
          scf.ChequeNo,
          scf.ReceivedDate,
          scf.RecievedBy,
          mc.CourseName,
          mc.CourseDuration
        FROM dbo.StudentCourseFees scf
        JOIN dbo.MasterCourse mc ON scf.CourseId = mc.CourseId
        WHERE scf.StudentId=@id AND scf.CourseId=@cid AND scf.Active=1
        ORDER BY scf.InstallmentNo ASC
      `);

    if (!result.recordset.length) {
      return res.status(404).json({ message: "No installment found for this course & student" });
    }

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
const { Document, Packer, Table, TableRow, TableCell, Paragraph, TextRun, ImageRun } = require("docx");

const profileDir = path.join(__dirname, "../images/UserProfileImages/ThumbImages");
const documentDir = path.join(__dirname, "../images/UserDocumentImages");
const receiptDir = path.join(__dirname, "../../uploads/receipts");

if (!fs.existsSync(receiptDir)) fs.mkdirSync(receiptDir, { recursive: true });

exports.generateReceipt = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await connectDB();

    // 1. Fetch fee payment history
    const feeResult = await pool.request().input("id", id)
      .query("SELECT * FROM dbo.StudentCourseFees WHERE StudentId=@id AND Active=1 ORDER BY InstallmentNo ASC");

    if (!feeResult.recordset.length) {
      return res.status(404).json({ message: "No payments found" });
    }

    const feeRecords = feeResult.recordset;

    // 2. Fetch student details
    const studentQuery = await pool.request().input("id", id)
      .query("SELECT * FROM dbo.StudentRegistration WHERE StudentId = @id");

    const student = studentQuery.recordset[0];
    if (!student) return res.status(404).json({ message: "Student not found" });

    // 3. Fetch course details
    const courseQuery = await pool.request().input("cid", feeRecords[0].CourseId)
      .query("SELECT * FROM dbo.MasterCourse WHERE CourseId = @cid");

    const course = courseQuery.recordset[0] || { CourseName: "CITN Course", CourseFees: feeRecords[0].CourseFees };

    // 4. Build installment table rows
    const tableRows = [
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ text: "Installment No", bold: true })] }),
          new TableCell({ children: [new Paragraph({ text: "Paid Amount (₹)", bold: true })] }),
          new TableCell({ children: [new Paragraph({ text: "Discount (₹)", bold: true })] }),
          new TableCell({ children: [new Paragraph({ text: "Payment Mode", bold: true })] }),
          new TableCell({ children: [new Paragraph({ text: "Received Date", bold: true })] }),
          new TableCell({ children: [new Paragraph({ text: "Received By", bold: true })] })
        ]
      })
    ];

    feeRecords.forEach(r => {
      tableRows.push(
        new TableRow({
          children: [
            new TableCell({ children: [new Paragraph(String(r.InstallmentNo || "-"))] }),
            new TableCell({ children: [new Paragraph(String(r.CourseFees || "0"))] }),
            new TableCell({ children: [new Paragraph(String(r.Discount || "0"))] }),
            new TableCell({ children: [new Paragraph(r.ModeofPayment || "-")] }),
            new TableCell({ children: [new Paragraph(r.ReceivedDate ? new Date(r.ReceivedDate).toLocaleDateString("en-IN") : "-")] }),
            new TableCell({ children: [new Paragraph(r.RecievedBy || "-")] })
          ]
        })
      );
    });

    const receiptTable = new Table({ rows: tableRows });

    // 5. Header (Logo or Institute name)
    const headerPara = new Paragraph({
      children: [
        new TextRun({ text: "Center For Information Technology and Network", bold: true, size: 28 })
      ]
    });


    const institutePara = new Paragraph({
      children: [
        new TextRun({ text: "\nShop Number 12/2, Main Road Asola Fatehpur Beri, Chattarpur, Delhi - 110074 (India)", size: 22 }),
        new TextRun({ text: "\nPincode: 110074\n", size: 22 })
      ],
      spacing: { after: 400 }
    });

    const studentInfoPara = new Paragraph({
      children: [
        new TextRun({ text: `\nStudent: ${student.StudentFirstName} ${student.StudentLastName || ""}`, bold: true, size: 24 }),
        new TextRun({ text: `\nCourse: ${course.CourseName}`, bold: true, size: 24 }),
        new TextRun({ text: `\nTotal Fee: ₹${course.CourseFees}\n`, size: 22 })
      ],
      spacing: { after: 300 }
    });

    // 6. Photo & Document (if exist)
    const photoPara = fs.existsSync(path.join(profileDir, path.basename(student.ProfileImage || "")))
      ? new Paragraph({ children: [new ImageRun({ data: fs.readFileSync(path.join(profileDir, path.basename(student.ProfileImage))), transformation: { width: 120, height: 120 } })] })
      : new Paragraph("");

    const docPara = fs.existsSync(path.join(documentDir, path.basename(student.DocumentImage || "")))
      ? new Paragraph({ children: [new TextRun({ text: `Document Attached: ${path.basename(student.DocumentImage)}`, bold: true })] })
      : new Paragraph("");

    // 7. Generate receipt DOCX
    const doc = new Document({
      sections: [{
        children: [
          headerPara,
          institutePara,
          studentInfoPara,
          receiptTable,
          photoPara,
          docPara,
          new Paragraph({ children: [new TextRun({ text: "\nAuthorized Signature: ____________________", italics: true, size: 22 })], spacing: { before: 400 } })
        ]
      }]
    });

    const buffer = await Packer.toBuffer(doc);
    const fileName = `receipt_${id}.docx`;
    fs.writeFileSync(path.join(receiptDir, fileName), buffer);

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    res.setHeader("Content-Disposition", `attachment; filename=${fileName}`);
    res.send(buffer);

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getInstituteFeeEarningsHistory = async (req, res) => {
  try {
    const pool = await connectDB();

    /* ===== SUMMARY (PURE HISTORY) ===== */
    const summaryResult = await pool.request().query(`
      SELECT
        SUM(ISNULL(CourseFees,0) - ISNULL(Discount,0)) AS totalEarnings,
        COUNT(StudentCourseFeesId) AS totalPayments,
        SUM(
          CASE 
            WHEN MONTH(ReceivedDate)=MONTH(GETDATE())
             AND YEAR(ReceivedDate)=YEAR(GETDATE())
            THEN ISNULL(CourseFees,0)-ISNULL(Discount,0)
            ELSE 0
          END
        ) AS currentMonthEarnings,
        SUM(
          CASE 
            WHEN YEAR(ReceivedDate)=YEAR(GETDATE())
            THEN ISNULL(CourseFees,0)-ISNULL(Discount,0)
            ELSE 0
          END
        ) AS currentYearEarnings
      FROM dbo.StudentCourseFees
      WHERE ISNULL(CourseFees,0) > 0
        AND ReceivedDate IS NOT NULL
    `);

    /* ===== FULL PAYMENT HISTORY (NO YEAR FILTER) ===== */
    const historyResult = await pool.request().query(`
     SELECT
  scf.StudentCourseFeesId,
  scf.StudentId,

  -- Student
  s.StudentFirstName + ' ' + ISNULL(s.StudentLastName,'') AS StudentName,
  s.RegistrationNumber,

  -- Course
  mc.CourseName,

  -- Fees
  ISNULL(scf.CourseFees,0)        AS CourseFees,
  ISNULL(scf.Discount,0)          AS Discount,
  ISNULL(scf.CourseFees,0) 
    - ISNULL(scf.Discount,0)      AS NetAmount,

  -- Payment
  scf.ModeofPayment,
  scf.ChequeNo,
  scf.RecievedBy,
  scf.ReceivedDate

FROM StudentCourseFees scf
JOIN StudentRegistration s 
  ON s.StudentId = scf.StudentId
JOIN MasterCourse mc 
  ON mc.CourseId = scf.CourseId

-- ❌ no Active / Year / Month filter
ORDER BY scf.ReceivedDate DESC;

    `);

    res.json({
      summary: summaryResult.recordset[0],
      paymentHistory: historyResult.recordset
    });

  } catch (err) {
    console.error("Fee Audit Error:", err);
    res.status(500).json({ message: "Failed to fetch full fee history" });
  }
};

// Hard delete fee payment
exports.deleteFeePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await connectDB();

    // First, check if the payment exists
    const check = await pool.request()
      .input("id", id)
      .query("SELECT * FROM StudentCourseFees WHERE StudentCourseFeesId = @id");

    if (!check.recordset.length) {
      return res.status(404).json({ message: "Fee payment not found" });
    }

    // Hard delete the payment
    await pool.request()
      .input("id", id)
      .query("DELETE FROM StudentCourseFees WHERE StudentCourseFeesId = @id");

    res.json({ message: "Fee payment deleted permanently" });
  } catch (err) {
    console.error("Delete fee error:", err);
    res.status(500).json({ message: err.message });
  }
};

// Get available years from fees data
exports.getFeeYears = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT DISTINCT YEAR(ReceivedDate) as year
      FROM StudentCourseFees
      WHERE ReceivedDate IS NOT NULL
      ORDER BY year DESC
    `);

    const years = result.recordset.map(r => r.year);
    res.json(years);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getStudentsWithPendingInstallments = async (req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        s.StudentId,
        s.StudentFirstName + ' ' + ISNULL(s.StudentLastName,'') AS StudentName,
        s.RegistrationNumber,
        mc.CourseName,
        sc.TotalFee,
        ISNULL(SUM(scf.CourseFees - ISNULL(scf.Discount,0)),0) AS PaidAmount,
        (sc.TotalFee - ISNULL(SUM(scf.CourseFees - ISNULL(scf.Discount,0)),0)) AS PendingAmount
      FROM StudentCourse sc
      JOIN StudentRegistration s ON sc.StudentId = s.StudentId
      JOIN MasterCourse mc ON sc.CourseId = mc.CourseId
      LEFT JOIN StudentCourseFees scf
        ON sc.StudentId = scf.StudentId
       AND sc.CourseId = scf.CourseId
       AND scf.Active = 1
      WHERE sc.Active = 1
        AND sc.CourseCompleted IS NULL
      GROUP BY
        s.StudentId,
        s.StudentFirstName,
        s.StudentLastName,
        s.RegistrationNumber,
        mc.CourseName,
        sc.TotalFee
      HAVING (sc.TotalFee - ISNULL(SUM(scf.CourseFees - ISNULL(scf.Discount,0)),0)) > 0
      ORDER BY PendingAmount DESC
    `);

    res.json({
      count: result.recordset.length,
      pendingStudents: result.recordset
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


exports.getPendingFeesByMonth = async (req, res) => {
  try {
    const pool = await connectDB();
    const { month, year } = req.params;

    const result = await pool.request()
      .input("m", parseInt(month))
      .input("y", parseInt(year))
      .query(`
        SELECT * FROM dbo.StudentCourse 
        WHERE MONTH(CreatedOn)=@m 
          AND YEAR(CreatedOn)=@y 
          AND CourseCompleted IS NULL 
          AND Active=1
      `);

    res.json({ month, year, count: result.recordset.length, pending: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
