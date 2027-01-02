// backend/src/controllers/adminController.js
const path = require("path");
const fs = require("fs");
const { connectDB } = require("../config/db");
const bcrypt = require("bcrypt");
const multer = require("multer");
const PizZip = require("pizzip");
const Docxtemplater = require("docxtemplater");
const moment = require("moment");
const docxConverter = require("docx-pdf");
const libre = require("libreoffice-convert");


// Same folders you requested
const profileDir = path.join(__dirname, "../images/UserProfileImages/ThumbImages");
const documentDir = path.join(__dirname, "../images/UserDocumentImages");
const brochureDir = path.join(__dirname, "../uploads/brochures");

const coursePosterDir = path.join(__dirname, "../images/courses");

if (!fs.existsSync(coursePosterDir)) {
  fs.mkdirSync(coursePosterDir, { recursive: true });
}

const uploadCoursePoster = multer({
  storage: multer.memoryStorage(),
});
// Ensure folders exist
if (!fs.existsSync(profileDir)) fs.mkdirSync(profileDir, { recursive: true });
if (!fs.existsSync(documentDir)) fs.mkdirSync(documentDir, { recursive: true });
if (!fs.existsSync(brochureDir)) fs.mkdirSync(brochureDir, { recursive: true });


const ALLOWED_MASTER_TABLES = [
  "MasterCourse",
  "MasterExam",
  "MasterGrade",
  "MasterHoliday",
  "MasterInstallmentOption",
  "MasterItems",
  "MasterLeaveType",
  "MasterPostType",
  "MasterTimeTable",
  "MasterUserType",
  "MasterDesignation",
  "MasterEmployeeType",
  "MasterAddress",
  "StudentInitialCode",
  "EmployeeInitialCode",
];



exports.getEnhancedDashboardStats = async (req, res) => {
  try {
    const pool = await connectDB();

    // Get all stats in parallel
    const [
      studentsResult,
      coursesResult,
      teachersResult,
      enrollmentsResult,
      earningsResult,
      studentsWithoutCourseResult,
      teachersWithoutCourseResult
    ] = await Promise.all([
      pool.request().query(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN Active=1 THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN Active=0 THEN 1 ELSE 0 END) as inactive
        FROM StudentRegistration
      `),
      pool.request().query(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN Active=1 THEN 1 ELSE 0 END) as active,
          SUM(CASE WHEN OnWeb=1 THEN 1 ELSE 0 END) as onWeb
        FROM MasterCourse
      `),
      pool.request().query(`
        SELECT COUNT(*) as total
        FROM EmployeeRegistration 
        WHERE EmployeeTypeId=2 AND Active=1
      `),
      pool.request().query(`
        SELECT 
          COUNT(*) as total,
          SUM(CASE WHEN Status='pending' THEN 1 ELSE 0 END) as pending,
          SUM(CASE WHEN Status='approved' THEN 1 ELSE 0 END) as approved,
          SUM(CASE WHEN Status='rejected' THEN 1 ELSE 0 END) as rejected
        FROM CourseEnrollments
      `),
      pool.request().query(`
SELECT
  SUM(CourseFees - ISNULL(Discount,0)) AS lifetime,
  SUM(CASE 
        WHEN MONTH(ReceivedDate)=MONTH(GETDATE()) 
         AND YEAR(ReceivedDate)=YEAR(GETDATE())
        THEN CourseFees - ISNULL(Discount,0)
      END) AS currentMonth,
  SUM(CASE 
        WHEN YEAR(ReceivedDate)=YEAR(GETDATE())
        THEN CourseFees - ISNULL(Discount,0)
      END) AS currentYear
FROM StudentCourseFees
WHERE Active = 1;

      `),
      // COUNT-only queries — dashboard previously downloaded full row
      // lists from separate endpoints just to display these two numbers
      pool.request().query(`
        SELECT COUNT(*) as count
        FROM dbo.StudentRegistration
        WHERE StudentId NOT IN (SELECT StudentId FROM dbo.StudentCourseMap WHERE Active = 1)
      `),
      pool.request().query(`
        SELECT COUNT(*) as count
        FROM dbo.EmployeeRegistration
        WHERE EmployeeTypeId = 2
          AND EmployeeId NOT IN (SELECT EmployeeId FROM dbo.FacultyCourseMap WHERE Active = 1)
      `)
    ]);

    // 🎓 Certificate stats (from persistent StudentCertificate table)
    let certificates = { total: 0, today: 0, thisMonth: 0, revoked: 0 };
    try {
      const certResult = await pool.request().query(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN CAST(CreatedOn AS DATE) = CAST(GETDATE() AS DATE) THEN 1 ELSE 0 END) AS today,
          SUM(CASE WHEN MONTH(CreatedOn) = MONTH(GETDATE()) AND YEAR(CreatedOn) = YEAR(GETDATE()) THEN 1 ELSE 0 END) AS thisMonth,
          SUM(CASE WHEN Status = 'Revoked' THEN 1 ELSE 0 END) AS revoked
        FROM dbo.StudentCertificate
        WHERE Active = 1
      `);
      const c = certResult.recordset[0] || {};
      certificates = {
        total: c.total || 0,
        today: c.today || 0,
        thisMonth: c.thisMonth || 0,
        revoked: c.revoked || 0
      };
    } catch (certErr) {
      console.error("Certificate stats unavailable:", certErr.message);
    }

    res.json({
      students: studentsResult.recordset[0],
      courses: coursesResult.recordset[0],
      teachers: teachersResult.recordset[0].total || 0,
      enrollments: enrollmentsResult.recordset[0],
      earnings: earningsResult.recordset[0],
      certificates,
      studentsWithoutCourse: studentsWithoutCourseResult.recordset[0]?.count || 0,
      teachersWithoutCourse: teachersWithoutCourseResult.recordset[0]?.count || 0
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


exports.getAllUsers = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT 
        u.UserId,
        u.UserName,
        u.UserTypeId,
        u.Active,
        u.CreatedOn,
        e.EmployeeName,
        s.StudentFirstName,
        s.RegistrationNumber
      FROM dbo.UserDetail u
      LEFT JOIN dbo.EmployeeRegistration e ON u.EmployeeId = e.EmployeeId
      LEFT JOIN dbo.StudentRegistration s ON u.StudentId = s.StudentId
      ORDER BY u.UserId DESC
    `);

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// Get all tables for management
exports.getAllTablesForManagement = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT 
        t.TABLE_SCHEMA as schema_name,
        t.TABLE_NAME as table_name,
        pk.COLUMN_NAME as primary_key,
        t.TABLE_TYPE as table_type,
        (
          SELECT COUNT(*) 
          FROM INFORMATION_SCHEMA.COLUMNS cols
          WHERE cols.TABLE_NAME = t.TABLE_NAME
            AND cols.COLUMN_NAME = 'Active'
        ) as has_active_column,
        (
          SELECT COUNT(*) 
          FROM sys.indexes i
          INNER JOIN sys.tables tb ON tb.object_id = i.object_id
          WHERE tb.name = t.TABLE_NAME
            AND i.is_primary_key = 1
        ) as has_primary_key
      FROM INFORMATION_SCHEMA.TABLES t
      LEFT JOIN (
        SELECT ku.TABLE_SCHEMA, ku.TABLE_NAME, ku.COLUMN_NAME
        FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
        INNER JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE ku
          ON tc.CONSTRAINT_NAME = ku.CONSTRAINT_NAME
          AND tc.TABLE_SCHEMA = ku.TABLE_SCHEMA
          AND tc.TABLE_NAME = ku.TABLE_NAME
        WHERE tc.CONSTRAINT_TYPE = 'PRIMARY KEY'
      ) pk
        ON pk.TABLE_NAME = t.TABLE_NAME 
        AND pk.TABLE_SCHEMA = t.TABLE_SCHEMA
      WHERE t.TABLE_TYPE = 'BASE TABLE'
        AND t.TABLE_NAME NOT LIKE 'sys%'
        AND t.TABLE_NAME NOT LIKE 'MS%'
      ORDER BY t.TABLE_NAME
    `);

    // Separate master tables from others
    const masterTables = result.recordset.filter(table =>
      ALLOWED_MASTER_TABLES.includes(table.table_name)
    );

    const otherTables = result.recordset.filter(table =>
      !ALLOWED_MASTER_TABLES.includes(table.table_name)
    );

    res.json({
      masterTables: masterTables,
      otherTables: otherTables,
      totalTables: result.recordset.length
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Bulk operations
exports.bulkDeleteTableData = async (req, res) => {
  try {
    const { table, pk } = req.params;
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ message: 'No IDs provided' });
    }

    const pool = await connectDB();

    // Check if table has Active column
    const checkResult = await pool.request().query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_NAME = '${table}' 
        AND COLUMN_NAME = 'Active'
    `);

    const idList = ids.map(id => `'${id}'`).join(',');
    let query;

    if (checkResult.recordset.length > 0) {
      // Soft delete
      query = `
        UPDATE [dbo].[${table}]
        SET Active = 0
        WHERE [${pk}] IN (${idList})
      `;
    } else {
      // Hard delete
      query = `
        DELETE FROM [dbo].[${table}]
        WHERE [${pk}] IN (${idList})
      `;
    }

    const result = await pool.request().query(query);

    res.json({
      message: `${result.rowsAffected} records deleted successfully`,
      affected: result.rowsAffected
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.previewCertificate = async (req, res) => {
  try {
    const { studentId, courseId, grade, dateOfJoining, completionDate, issueDate, type } = req.body;

    if (!studentId || !courseId) {
      return res.status(400).json({ message: "studentId and courseId are required" });
    }

    // Preview renders exactly ONE temporary PDF. It is NOT a certificate
    // asset: it is served once for the in-browser preview and removed
    // shortly afterwards. No DOCX is ever persisted.
    const {
      CERTIFICATE_TYPES,
      renderCertificatePdf,
      removeGeneratedCertificate,
    } = require("../utils/certificateFiles");

    const pool = await connectDB();

    const result = await pool.request()
      .input("studentId", studentId)
      .input("courseId", courseId)
      .query(`
        SELECT
          s.StudentFirstName + ' ' + ISNULL(s.StudentLastName,'') as name,
          s.FathersName,
          s.RegistrationNumber,
          mc.CourseName,
          mc.CourseDuration
        FROM StudentRegistration s
        JOIN StudentCourseMap scm ON scm.StudentId = s.StudentId
        JOIN MasterCourse mc ON mc.CourseId = scm.CourseId
        WHERE s.StudentId=@studentId AND mc.CourseId=@courseId
      `);

    if (!result.recordset.length) {
      return res.status(404).json({ message: "Student or Course not found" });
    }

    const data = result.recordset[0];

    const files = await renderCertificatePdf({
      studentName: data.name,
      fathersName: data.FathersName,
      registrationNumber: `PREVIEW_${data.RegistrationNumber || studentId}`,
      courseName: data.CourseName,
      courseDuration: data.CourseDuration,
      grade,
      dateOfJoining,
      completionDate,
      issueDate,
      type: CERTIFICATE_TYPES.includes(type) ? type : "basic",
    });

    const previewUrl = `${req.protocol}://${req.get("host")}/certificates/${files.pdfFileName}`;

    res.json({ success: true, previewUrl });

    // The preview PDF is ephemeral — delete it shortly after the
    // response so the browser has time to fetch it but it never
    // accumulates in storage.
    setTimeout(() => {
      removeGeneratedCertificate(files.pdfFileName);
    }, 120000);
  } catch (err) {
    console.error("Certificate Preview Error:", err);
    res.status(500).json({ message: err.message });
  }
};




// Export table data to CSV/Excel
exports.exportTableData = async (req, res) => {
  try {
    const { table } = req.params;
    const { format = 'csv' } = req.query;

    const pool = await connectDB();
    const result = await pool.request().query(`SELECT * FROM [dbo].[${table}]`);

    if (format === 'json') {
      res.json(result.recordset);
    } else if (format === 'csv') {
      // Convert to CSV
      if (result.recordset.length === 0) {
        return res.status(404).json({ message: 'No data to export' });
      }

      const columns = Object.keys(result.recordset[0]);
      let csv = columns.join(',') + '\n';

      result.recordset.forEach(row => {
        const values = columns.map(col => {
          let value = row[col];
          if (value === null || value === undefined) return '';
          if (typeof value === 'string' && value.includes(',')) {
            return `"${value}"`;
          }
          return value;
        });
        csv += values.join(',') + '\n';
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=${table}_${Date.now()}.csv`);
      res.send(csv);
    } else {
      res.status(400).json({ message: 'Unsupported format' });
    }
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


exports.createUser = async (req, res) => {
  try {
    const { UserName, Password, UserTypeId, EmployeeId, StudentId } = req.body;

    if (!UserName || !Password || !UserTypeId) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const pool = await connectDB();
    const hashed = await bcrypt.hash(Password, 10);

    await pool.request()
      .input("UserName", UserName)
      .input("Password", hashed)
      .input("UserTypeId", UserTypeId)
      .input("EmployeeId", EmployeeId || null)
      .input("StudentId", StudentId || null)
      .query(`
        INSERT INTO dbo.UserDetail
        (UserName, Password, UserTypeId, Active, CreatedBy, CreatedOn, EmployeeId, StudentId)
        VALUES
        (@UserName, @Password, @UserTypeId, 1, 1, GETDATE(), @EmployeeId, @StudentId)
      `);

    res.json({ message: "User created successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.activateUser = async (req, res) => {
  try {
    const pool = await connectDB();

    await pool.request()
      .input("id", req.params.id)
      .query(`
        UPDATE dbo.UserDetail
        SET Active = 1, UpdatedOn = GETDATE()
        WHERE UserId = @id
      `);

    res.json({ message: "User activated successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


exports.softDeleteUser = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool.request()
      .input("id", req.params.id)
      .query(`
        UPDATE dbo.UserDetail
        SET Active = 0, UpdatedOn = GETDATE()
        WHERE UserId = @id
      `);

    res.json({ message: "User soft deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.hardDeleteUser = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool.request()
      .input("id", req.params.id)
      .query(`DELETE FROM dbo.UserDetail WHERE UserId = @id`);

    res.json({ message: "User permanently deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};




// Fetch any table (admin only)
exports.getTableData = async (req, res) => {
  try {
    const { table } = req.params;

    if (!ALLOWED_MASTER_TABLES.includes(table)) {
      return res.status(403).json({ message: "Table not allowed" });
    }

    const pool = await connectDB();
    const result = await pool.request().query(`SELECT * FROM [dbo].[${table}]`);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Insert into any table (admin only)
exports.insertIntoTable = async (req, res) => {
  const { table } = req.params;
  if (!ALLOWED_MASTER_TABLES.includes(table))
    return res.status(403).json({ message: "Table not allowed" });

  return require("./tableController").insertTableData(req, res);
};


// Update any table by PK (admin only)
exports.updateTableData = async (req, res) => {
  const { table } = req.params;
  if (!ALLOWED_MASTER_TABLES.includes(table))
    return res.status(403).json({ message: "Table not allowed" });

  return require("./tableController").updateTableData(req, res);
};


// Delete any table row by PK (admin only)
exports.deleteTableData = async (req, res) => {
  const { table } = req.params;
  if (!ALLOWED_MASTER_TABLES.includes(table))
    return res.status(403).json({ message: "Table not allowed" });

  return require("./tableController").deleteTableData(req, res);
};

// Fetch all courses
exports.getCourses = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query("SELECT * FROM dbo.MasterCourse");
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
// Add new course
exports.addCourse = async (req, res) => {
  try {
    const pool = await connectDB();

    const {
      CourseName,
      CourseFees,
      CourseDuration,
      CourseDescription,
      OnWeb,
      Active,
      CategoryId,
      SubcategoryId,
      CourseLevel,
      CourseType,
      Keywords,
      Featured,
      DisplayOrder,
      DiscountedFee,
      Certificate,
      TagIds,
    } = req.body;

    let posterFile = null;

    // Handle poster upload
    if (req.file) {
      const ext = path.extname(req.file.originalname);
      posterFile = `course_${Date.now()}${ext}`;
      fs.writeFileSync(
        path.join(coursePosterDir, posterFile),
        req.file.buffer
      );
    }

    const inserted = await pool.request()
      .input("CourseName", CourseName)
      .input("CourseFees", CourseFees || null)
      .input("CourseDuration", CourseDuration || null)
      .input("CourseDescription", CourseDescription || null)
      .input("CoursePoster", posterFile)
      .input("OnWeb", OnWeb === "true" || OnWeb === 1 ? 1 : 0)
      .input("Active", Active === "true" || Active === 1 ? 1 : 0)
      .input("CategoryId", CategoryId || null)
      .input("SubcategoryId", SubcategoryId || null)
      .input("CourseLevel", CourseLevel || null)
      .input("CourseType", CourseType || null)
      .input("Keywords", Keywords || null)
      .input("Featured", Featured === "true" || Featured === 1 || Featured === true ? 1 : 0)
      .input("DisplayOrder", DisplayOrder || 0)
      .input("DiscountedFee", DiscountedFee || null)
      .input("Certificate", Certificate === "true" || Certificate === 1 || Certificate === true ? 1 : 0)
      .query(`
        INSERT INTO dbo.MasterCourse
        (CourseName, CourseFees, CourseDuration, CourseDescription, CoursePoster, OnWeb, Active,
         CategoryId, SubcategoryId, CourseLevel, CourseType, Keywords, Featured, DisplayOrder, DiscountedFee, Certificate, CreatedOn)
        VALUES
        (@CourseName, @CourseFees, @CourseDuration, @CourseDescription, @CoursePoster, @OnWeb, @Active,
         @CategoryId, @SubcategoryId, @CourseLevel, @CourseType, @Keywords, @Featured, @DisplayOrder, @DiscountedFee, @Certificate, GETDATE());
        SELECT SCOPE_IDENTITY() AS CourseId;
      `);

    const courseId = inserted.recordset?.[0]?.CourseId;
    const tagIds = String(TagIds || "")
      .split(",")
      .map((id) => Number(id))
      .filter(Boolean);
    if (courseId && tagIds.length) {
      for (const tagId of tagIds) {
        await pool
          .request()
          .input("CourseId", courseId)
          .input("TagId", tagId)
          .query("INSERT INTO dbo.CmsCourseTagMap (CourseId, TagId) VALUES (@CourseId, @TagId)");
      }
    }

    res.json({ message: "Course added successfully", CourseId: courseId });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
// Update course
exports.updateCourse = async (req, res) => {
  try {
    const pool = await connectDB();
    const { id } = req.params;

    const {
      CourseName,
      CourseFees,
      CourseDuration,
      CourseDescription,
      OnWeb,
      Active,
      CategoryId,
      SubcategoryId,
      CourseLevel,
      CourseType,
      Keywords,
      Featured,
      DisplayOrder,
      DiscountedFee,
      Certificate,
      TagIds,
    } = req.body;

    let posterQuery = "";
    let posterFile = null;

    // If new poster uploaded
    if (req.file) {
      const ext = path.extname(req.file.originalname);
      posterFile = `course_${id}_${Date.now()}${ext}`;
      fs.writeFileSync(
        path.join(coursePosterDir, posterFile),
        req.file.buffer
      );
      posterQuery = ", CoursePoster=@CoursePoster";
    }

    const request = pool.request()
      .input("id", id)
      .input("CourseName", CourseName)
      .input("CourseFees", CourseFees || null)
      .input("CourseDuration", CourseDuration || null)
      .input("CourseDescription", CourseDescription || null)
      .input("OnWeb", OnWeb === "true" || OnWeb === 1 ? 1 : 0)
      .input("Active", Active === "true" || Active === 1 ? 1 : 0);

    if (posterFile) {
      request.input("CoursePoster", posterFile);
    }

    await request.query(`
      UPDATE dbo.MasterCourse
      SET 
        CourseName=@CourseName,
        CourseFees=@CourseFees,
        CourseDuration=@CourseDuration,
        CourseDescription=@CourseDescription,
        OnWeb=@OnWeb
        ${posterQuery},
        Active=@Active,
        UpdatedOn=GETDATE()
      WHERE CourseId=@id
    `);

    res.json({ message: "Course updated successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};



// Delete course
exports.deleteCourse = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool.request().input("id", req.params.id).query("DELETE FROM dbo.MasterCourse WHERE CourseId=@id");
    res.json({ message: "Course Deleted Successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Upload brochure (course brochure)
exports.uploadBrochure = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await connectDB();
    if (!req.file) return res.status(400).json({ message: "No brochure uploaded" });

    const fileName = `${id}.pdf`;
    fs.writeFileSync(path.join(brochureDir, fileName), req.file.buffer);

    await pool.request().input("BrochureFile", fileName).input("id", id)
      .query("UPDATE dbo.MasterCourse SET BrochureFile=@BrochureFile WHERE CourseId=@id");

    res.json({ message: "Brochure uploaded", fileName });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Serve brochure
exports.getBrochure = (req, res) => {
  const filePath = path.join(brochureDir, `${req.params.id}.pdf`);
  if (!fs.existsSync(filePath)) return res.status(404).json({ message: "Brochure not found" });
  res.sendFile(filePath);
};

// Employee CRUD
exports.getEmployeeData = async (req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT 
        e.EmployeeId,
        e.EmpCode,
        e.EmployeeName,
        e.PostTypeId,
        e.MobileNo,
        e.EmailId,
        u.UserId

      FROM EmployeeRegistration e

      -- 🔥 SINGLE USER PER EMPLOYEE
      LEFT JOIN (
        SELECT EmployeeId, MAX(UserId) AS UserId
        FROM UserDetail
        GROUP BY EmployeeId
      ) u ON u.EmployeeId = e.EmployeeId

      WHERE e.EmployeeTypeId = 2

      ORDER BY e.EmployeeId DESC
    `);

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};



exports.addEmployee = async (req, res) => {
  try {
    const pool = await connectDB();

    const {
      EmpInitialCodeId,
      EmpCode,
      EmployeeName,
      DOB,
      DOJ,
      FathersName,
      Gender,
      EmployeeTypeId,
      PostTypeId,
      DesignationId,
      Salary,
      Married,
      PresentAddress,
      PermanentAddress,
      MobileNo,
      ResidenceMobileNo,
      EmailId,
      EducationQualification,
      ProfessionalQualification,
      TotalExperience,
      ReferenceBy,
      LastWorkingPlace,
      Status
    } = req.body;

    // ✅ Validation
    if (!EmpCode || !EmployeeName || !EmployeeTypeId || !PostTypeId || !DOJ || !FathersName || !Gender) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    /* ================= FILE HANDLING ================= */

    let profilePath = null;
    let documentPath = null;

    // Profile Image
    if (req.files?.profile) {
      const ext = path.extname(req.files.profile[0].originalname);
      const fileName = `emp_${Date.now()}${ext}`;

      fs.writeFileSync(
        path.join(profileDir, fileName),
        req.files.profile[0].buffer
      );

      profilePath = `~/images/UserProfileImages/ThumbImages/${fileName}`;
    }

    // Document
    if (req.files?.document) {
      const ext = path.extname(req.files.document[0].originalname);
      const fileName = `emp_doc_${Date.now()}${ext}`;

      fs.writeFileSync(
        path.join(documentDir, fileName),
        req.files.document[0].buffer
      );

      documentPath = `~/images/UserDocumentImages/${fileName}`;
    }

    /* ================= DB INSERT ================= */

    const result = await pool.request()
      .input("EmpInitialCodeId", EmpInitialCodeId || null)
      .input("EmpCode", EmpCode)
      .input("EmployeeName", EmployeeName)
      .input("DOB", DOB ? new Date(DOB) : null)
      .input("DOJ", new Date(DOJ))
      .input("FathersName", FathersName)
      .input("Gender", Gender)
      .input("EmployeeTypeId", EmployeeTypeId)
      .input("PostTypeId", PostTypeId)
      .input("DesignationId", DesignationId || null)
      .input("Salary", Salary ?? 0)
      .input("Married", Married ?? 0)
      .input("PresentAddress", PresentAddress || "NA")
      .input("PermanentAddress", PermanentAddress || null)
      .input("MobileNo", MobileNo || null)
      .input("ResidenceMobileNo", ResidenceMobileNo || null)
      .input("EmailId", EmailId || null)
      .input("ProfileImage", profilePath)
      .input("DocumentImage", documentPath)
      .input("EducationQualification", EducationQualification || null)
      .input("ProfessionalQualification", ProfessionalQualification || null)
      .input("TotalExperience", TotalExperience || null)
      .input("ReferenceBy", ReferenceBy || null)
      .input("LastWorkingPlace", LastWorkingPlace || null)
      .input("Status", Status || 1)
      .query(`
        INSERT INTO dbo.EmployeeRegistration
        (
          EmpInitialCodeId, EmpCode, EmployeeName, DOB, DOJ, FathersName, Gender,
          EmployeeTypeId, PostTypeId, DesignationId,
          Salary, Married, PresentAddress, PermanentAddress,
          MobileNo, ResidenceMobileNo, EmailId,
          ProfileImage, DocumentImage,
          EducationQualification, ProfessionalQualification,
          TotalExperience, ReferenceBy, LastWorkingPlace,
          Status, Active, CreatedBy, CreatedOn
        )
        VALUES
        (
          @EmpInitialCodeId, @EmpCode, @EmployeeName, @DOB, @DOJ, @FathersName, @Gender,
          @EmployeeTypeId, @PostTypeId, @DesignationId,
          @Salary, @Married, @PresentAddress, @PermanentAddress,
          @MobileNo, @ResidenceMobileNo, @EmailId,
          @ProfileImage, @DocumentImage,
          @EducationQualification, @ProfessionalQualification,
          @TotalExperience, @ReferenceBy, @LastWorkingPlace,
          @Status, 1, 1, GETDATE()
        );

        SELECT SCOPE_IDENTITY() AS EmployeeId;
      `);

    const employeeId = result.recordset[0].EmployeeId;

    /* ================= TEACHER LOGIN ================= */

    if (EmployeeTypeId == 2) {
      const username = `${EmployeeName.toLowerCase().replace(/\s+/g, "")}@citn.in`;
      const defaultPass = "Teacher@123";
      const hashed = await bcrypt.hash(defaultPass, 10);

      await pool.request()
        .input("UserName", username)
        .input("Password", hashed)
        .input("UserTypeId", 2)
        .input("EmployeeId", employeeId)
        .query(`
          INSERT INTO dbo.UserDetail
          (UserName, Password, UserTypeId, Active, CreatedBy, CreatedOn, EmployeeId)
          VALUES (@UserName, @Password, @UserTypeId, 1, 1, GETDATE(), @EmployeeId)
        `);

      return res.json({
        message: "Teacher added with profile & login",
        EmployeeId: employeeId,
        username,
        defaultPass
      });
    }

    res.json({ message: "Employee added successfully", EmployeeId: employeeId });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};

exports.updateEmployee = async (req, res) => {
  try {
    const pool = await connectDB();
    const employeeId = req.params.id;

    const request = pool.request();
    const keys = Object.keys(req.body);

    /* ================= BODY FIELDS ================= */
    keys.forEach(k => {
      request.input(k, req.body[k]);
    });

    /* ================= FILE HANDLING ================= */

    // Profile Image
    if (req.files?.profile) {
      const ext = path.extname(req.files.profile[0].originalname);
      const fileName = `emp_${employeeId}${ext}`;

      fs.writeFileSync(
        path.join(profileDir, fileName),
        req.files.profile[0].buffer
      );

      request.input(
        "ProfileImage",
        `~/images/UserProfileImages/ThumbImages/${fileName}`
      );
      keys.push("ProfileImage");
    }

    // Document Image
    if (req.files?.document) {
      const ext = path.extname(req.files.document[0].originalname);
      const fileName = `emp_doc_${employeeId}${ext}`;

      fs.writeFileSync(
        path.join(documentDir, fileName),
        req.files.document[0].buffer
      );

      request.input(
        "DocumentImage",
        `~/images/UserDocumentImages/${fileName}`
      );
      keys.push("DocumentImage");
    }

    /* ================= UPDATED METADATA ================= */
    request.input("UpdatedBy", 1);
    request.input("UpdatedOn", new Date());
    keys.push("UpdatedBy", "UpdatedOn");

    /* ================= FINAL UPDATE ================= */

    request.input("id", employeeId);

    const updateQuery = `
      UPDATE dbo.EmployeeRegistration
      SET ${[...new Set(keys)].map(k => `${k}=@${k}`).join(",")}
      WHERE EmployeeId=@id
    `;

    await request.query(updateQuery);

    res.json({ message: "Employee updated successfully" });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
};
exports.getEmployeeById = async (req, res) => {
  try {
    const pool = await connectDB();
    const { id } = req.params;

    const result = await pool.request()
      .input("id", id)
      .query(`
        SELECT 
          e.*,
          u.UserId,
          u.UserName
        FROM dbo.EmployeeRegistration e
        LEFT JOIN dbo.UserDetail u 
          ON u.EmployeeId = e.EmployeeId
        WHERE e.EmployeeId = @id
      `);

    if (!result.recordset.length) {
      return res.status(404).json({ message: "Employee not found" });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteEmployee = async (req, res) => {
  try {
    const pool = await connectDB();
    await pool.request().input("id", req.params.id).query(
      "UPDATE EmployeeRegistration SET Active=0 WHERE EmployeeId=@id; UPDATE FacultyCourseMap SET Active=0 WHERE EmployeeId=@id; UPDATE UserDetail SET Active=0 WHERE EmployeeId=@id;");
    res.json({ message: "Employee Deleted Successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.assignCourseToTeacher = async (req, res) => {
  try {
    const { courseId, employeeId } = req.body;
    const pool = await connectDB();

    /* ================= CHECK EXISTING ================= */
    const existing = await pool.request()
      .input("CourseId", courseId)
      .input("EmployeeId", employeeId)
      .query(`
        SELECT MapId, Active
        FROM FacultyCourseMap
        WHERE CourseId=@CourseId AND EmployeeId=@EmployeeId
      `);

    if (existing.recordset.length) {
      const row = existing.recordset[0];

      // 🚫 Already active
      if (row.Active === 1) {
        return res.status(409).json({
          message: "This course is already assigned to the faculty",
        });
      }

      // ♻ Reactivate old mapping
      await pool.request()
        .input("MapId", row.MapId)
        .query(`
          UPDATE FacultyCourseMap
          SET Active=1, AssignedOn=GETDATE()
          WHERE MapId=@MapId
        `);

      return res.json({ message: "Course reassigned to faculty" });
    }

    /* ================= INSERT NEW ================= */
    await pool.request()
      .input("CourseId", courseId)
      .input("EmployeeId", employeeId)
      .query(`
        INSERT INTO FacultyCourseMap
        (CourseId, EmployeeId, AssignedOn, Active)
        VALUES (@CourseId, @EmployeeId, GETDATE(), 1)
      `);

    res.json({ message: "Course assigned successfully" });

  } catch (err) {
    // 🔥 Duplicate key (unique index)
    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({
        message: "This course is already assigned to the selected faculty",
      });
    }

    console.error("Assign course error:", err);
    res.status(500).json({ message: "Failed to assign course" });
  }
};

// GET teacher assigned to a course
exports.getTeacherByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("cid", courseId)
      .query(`
        SELECT TOP 1
          er.EmployeeId,
          er.EmployeeName,
          er.EmailId,
          er.MobileNo,
          fc.AssignedOn
        FROM FacultyCourseMap fc
        INNER JOIN EmployeeRegistration er
          ON er.EmployeeId = fc.EmployeeId
        WHERE fc.CourseId = @cid
          AND fc.Active = 1
          AND er.Active = 1
        ORDER BY fc.AssignedOn DESC
      `);

    // ❗ No teacher assigned
    if (!result.recordset.length) {
      return res.json(null);
    }

    res.json(result.recordset[0]);
  } catch (err) {
    console.error("Get teacher by course error:", err);
    res.status(500).json({ message: err.message });
  }
};

// Add these to existing exports in adminController.js

exports.getStudentInitialCodes = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT * FROM dbo.StudentInitialCode WHERE Active = 1
    `);
    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.assignCourseToStudent = async (req, res) => {
  try {
    const pool = await connectDB();
    const { studentId, courseId } = req.body;

    if (!studentId || !courseId) {
      return res.status(400).json({ message: "StudentId & CourseId required" });
    }

    // Check if already assigned
    const existing = await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .query(`
        SELECT * FROM dbo.StudentCourseMap 
        WHERE StudentId = @StudentId AND CourseId = @CourseId
      `);

    if (existing.recordset.length > 0) {
      return res.status(409).json({ message: "Course already assigned to student" });
    }

    await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .query(`
        INSERT INTO dbo.StudentCourseMap 
        (StudentId, CourseId, Active, AssignedOn) 
        VALUES (@StudentId, @CourseId, 1, GETDATE())
      `);

    res.json({ message: "Course assigned to student successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
exports.removeStudentCourse = async (req, res) => {
  try {
    const pool = await connectDB();
    const { studentId, courseId } = req.params;

    // 🔐 Validation
    if (!studentId || !courseId) {
      return res.status(400).json({
        message: "studentId and courseId are required",
      });
    }

    if (isNaN(studentId) || isNaN(courseId)) {
      return res.status(400).json({
        message: "Invalid studentId or courseId",
      });
    }

    const result = await pool.request()
      .input("StudentId", Number(studentId))
      .input("CourseId", Number(courseId))
      .query(`
        DELETE FROM dbo.StudentCourseMap
        WHERE StudentId=@StudentId AND CourseId=@CourseId
      `);

    if (result.rowsAffected[0] === 0) {
      return res.status(404).json({
        message: "Course not assigned to this student",
      });
    }

    res.json({ message: "Course removed successfully" });
  } catch (err) {
    console.error("REMOVE STUDENT COURSE ERROR:", err);
    res.status(500).json({ message: "Server error" });
  }
};


exports.addStudent = async (req, res) => {
  try {
    const mssql = require("mssql");
    const {
      enqueueRegistrationNotificationsInTransaction,
    } = require("../services/communication/notificationEngine");
    const {
      checkSqlServerHealth,
    } = require("../services/communication/connectionHealthManager");
    const { CONNECTION_STATES } = require("../services/communication/constants");

    // Verify SQL Server availability before registration + notification job creation (Part 4.3)
    const sqlHealth = await checkSqlServerHealth();
    if (sqlHealth.status === CONNECTION_STATES.DISCONNECTED || sqlHealth.status === CONNECTION_STATES.AUTHENTICATION_ERROR) {
      return res.status(503).json({
        message: "Microsoft SQL Server is currently unavailable. Student registration was safely aborted.",
        error: sqlHealth.errorMessage,
      });
    }

    const pool = await connectDB();

    const {
      StudentFirstName,
      StudentLastName,
      RegistrationNumber,
      StudInitialCodeId,
      EmailId,
      Dob,
      DateOfJoining,
      Gender,
      Religion,
      Caste,
      FathersName,
      FathersMobileNo,
      MothersName,
      MothersMobileNo,
      BranchName,
      Address,
      City,
      State,
      Country,
      Pincode,
      ContactNo,
      HighestQualification,
      QualificationYear,
      Percentage,
      RegistratoinFee,
      ReferenceBy,
      Status,
      courseId,
      courseIds,
      notificationPreferences
    } = req.body;

    if (!StudentFirstName || !RegistrationNumber || !Dob) {
      return res.status(400).json({
        message: "StudentFirstName, RegistrationNumber & DOB are required"
      });
    }

    const registrationNumber = RegistrationNumber.trim();

    // Check duplicate Registration Number
    const existingStudent = await pool.request()
      .input("RegistrationNumber", registrationNumber)
      .query(`
        SELECT TOP 1 StudentId
        FROM dbo.StudentRegistration
        WHERE RegistrationNumber = @RegistrationNumber
      `);

    if (existingStudent.recordset.length > 0) {
      return res.status(409).json({
        message: "Registration number already used."
      });
    }

    let profilePath = null;
    let documentPath = null;

    // PROFILE IMAGE
    if (req.files?.profile) {
      const ext = path.extname(req.files.profile[0].originalname);
      const fileName = `student_${Date.now()}${ext}`;

      fs.writeFileSync(
        path.join(profileDir, fileName),
        req.files.profile[0].buffer
      );

      profilePath = `~/images/UserProfileImages/ThumbImages/${fileName}`;
    }

    // DOCUMENT IMAGE
    if (req.files?.document) {
      const ext = path.extname(req.files.document[0].originalname);
      const fileName = `student_doc_${Date.now()}${ext}`;

      fs.writeFileSync(
        path.join(documentDir, fileName),
        req.files.document[0].buffer
      );

      documentPath = `~/images/UserDocumentImages/${fileName}`;
    }

    // Pre-compute login password hash BEFORE starting DB transaction
    const passwordPlain = moment(Dob).format("DDMMYYYY");
    const passwordHash = await bcrypt.hash(passwordPlain, 10);

    // Normalize optional course assignment IDs (supports both singular courseId and array/CSV courseIds)
    const parsedCourseIds = new Set();
    if (courseId) parsedCourseIds.add(Number(courseId));
    if (Array.isArray(courseIds)) {
      courseIds.forEach((id) => {
        if (Number(id)) parsedCourseIds.add(Number(id));
      });
    } else if (typeof courseIds === "string" && courseIds.trim()) {
      courseIds.split(",").forEach((id) => {
        if (Number(id.trim())) parsedCourseIds.add(Number(id.trim()));
      });
    }

    let parsedNotifPrefs = null;
    if (notificationPreferences) {
      try {
        parsedNotifPrefs =
          typeof notificationPreferences === "string"
            ? JSON.parse(notificationPreferences)
            : notificationPreferences;
      } catch {
        parsedNotifPrefs = null;
      }
    }

    // Atomic SQL Server Transaction: StudentRegistration + UserDetail + CourseMap + NotificationQueue (Part 5.1)
    const tx = new mssql.Transaction(pool);
    await tx.begin();

    let studentId;
    let notificationSummary = { queuedCount: 0, jobs: [] };

    try {
      const insertResult = await new mssql.Request(tx)
        .input("StudInitialCodeId", StudInitialCodeId ? Number(StudInitialCodeId) : null)
        .input("StudentFirstName", StudentFirstName)
        .input("StudentLastName", StudentLastName || null)
        .input("RegistrationNumber", registrationNumber)
        .input("Gender", Gender || null)
        .input("Dob", new Date(Dob))
        .input("DateOfJoining", DateOfJoining ? new Date(DateOfJoining) : new Date())
        .input("Religion", Religion || null)
        .input("Caste", Caste || null)
        .input("FathersName", FathersName || null)
        .input("FathersMobileNo", FathersMobileNo || null)
        .input("MothersName", MothersName || null)
        .input("MothersMobileNo", MothersMobileNo || null)
        .input("BranchName", BranchName || null)
        .input("Address", Address || null)
        .input("City", City || null)
        .input("State", State || null)
        .input("Country", Country || null)
        .input("Pincode", Pincode || null)
        .input("ContactNo", ContactNo || null)
        .input("EmailId", EmailId || null)
        .input("HighestQualification", HighestQualification || null)
        .input("QualificationYear", QualificationYear || null)
        .input("Percentage", Percentage || null)
        .input("RegistratoinFee", RegistratoinFee || null)
        .input("ProfileImage", profilePath)
        .input("DocumentImage", documentPath)
        .input("ReferenceBy", ReferenceBy || null)
        .input("Status", Status || null)
        .input("CreatedBy", req.user?.UserId || 1)
        .query(`
          INSERT INTO dbo.StudentRegistration
          (
            StudInitialCodeId,
            StudentFirstName,
            StudentLastName,
            RegistrationNumber,
            Gender,
            Dob,
            Religion,
            Caste,
            FathersName,
            FathersMobileNo,
            MothersName,
            MothersMobileNo,
            BranchName,
            Address,
            City,
            State,
            Country,
            Pincode,
            ContactNo,
            EmailId,
            HighestQualification,
            QualificationYear,
            Percentage,
            RegistratoinFee,
            ProfileImage,
            DocumentImage,
            ReferenceBy,
            Status,
            Active,
            CreatedBy,
            CreatedOn
          )
          VALUES
          (
            @StudInitialCodeId,
            @StudentFirstName,
            @StudentLastName,
            @RegistrationNumber,
            @Gender,
            @Dob,
            @Religion,
            @Caste,
            @FathersName,
            @FathersMobileNo,
            @MothersName,
            @MothersMobileNo,
            @BranchName,
            @Address,
            @City,
            @State,
            @Country,
            @Pincode,
            @ContactNo,
            @EmailId,
            @HighestQualification,
            @QualificationYear,
            @Percentage,
            @RegistratoinFee,
            @ProfileImage,
            @DocumentImage,
            @ReferenceBy,
            @Status,
            1,
            @CreatedBy,
            @DateOfJoining
          );

          SELECT SCOPE_IDENTITY() AS StudentId;
        `);

      studentId = Number(insertResult.recordset[0].StudentId);

      // Create Login inside the same transaction
      await new mssql.Request(tx)
        .input("UserName", registrationNumber)
        .input("Password", passwordHash)
        .input("StudentId", studentId)
        .input("CreatedBy", req.user?.UserId || 1)
        .query(`
          INSERT INTO dbo.UserDetail
          (
            UserName,
            Password,
            UserTypeId,
            Active,
            CreatedBy,
            CreatedOn,
            StudentId
          )
          VALUES
          (
            @UserName,
            @Password,
            3,
            1,
            @CreatedBy,
            GETDATE(),
            @StudentId
          );
        `);

      // Assign Course(s) inside the same transaction
      for (const cid of parsedCourseIds) {
        await new mssql.Request(tx)
          .input("StudentId", studentId)
          .input("CourseId", cid)
          .query(`
            INSERT INTO dbo.StudentCourseMap
            (
              StudentId,
              CourseId,
              Active,
              AssignedOn
            )
            VALUES
            (
              @StudentId,
              @CourseId,
              1,
              GETDATE()
            );
          `);
      }

      // Queue up to 4 Registration Confirmation Notifications inside the SAME SQL transaction
      notificationSummary = await enqueueRegistrationNotificationsInTransaction(tx, {
        studentId,
        registrationNumber,
        studentFirstName: StudentFirstName,
        studentLastName: StudentLastName,
        contactNo: ContactNo,
        fathersName: FathersName,
        fathersMobileNo: FathersMobileNo,
        mothersName: MothersName,
        mothersMobileNo: MothersMobileNo,
        createdBy: req.user?.UserId || 1,
        channelOverrides: parsedNotifPrefs,
      });

      await tx.commit();
    } catch (txErr) {
      try {
        await tx.rollback();
      } catch {
        // ignore rollback secondary error
      }
      throw txErr;
    }

    // Device push (optional): queue the student for the biometric device.
    // Never fails the registration; the worker retries when the device is reachable.
    try {
      const { enqueueDeviceUser } = require("../services/biometric/deviceJobService");
      const { connectDB } = require("../config/db");
      await enqueueDeviceUser({ pool: await connectDB(), studentId });
    } catch (devErr) {
      console.error("Biometric device queue error (registration kept):", devErr.message);
    }

    res.json({
      message: "Student registered & login created",
      studentId,
      username: registrationNumber,
      initialPassword: passwordPlain,
      courseAssigned: parsedCourseIds.size > 0,
      notificationsQueued: notificationSummary.queuedCount,
      notificationJobs: notificationSummary.jobs,
    });

  } catch (err) {
    console.error("Add Student Error:", err);

    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({
        message: "Registration number already used."
      });
    }

    res.status(500).json({
      message: "Server error",
      error: err.message
    });
  }
};
exports.getStudents = async (req, res) => {
  try {
    const pool = await connectDB();

    const result = await pool.request().query(`
      SELECT
        s.StudentId,
        s.StudentFirstName,
        s.StudentLastName,
        s.RegistrationNumber,
        s.ContactNo,
        s.Active,

        -- 🔹 Course Info
        STRING_AGG(mc.CourseName, ', ') AS CourseNames

      FROM dbo.StudentRegistration s
      LEFT JOIN dbo.StudentCourseMap scm
        ON scm.StudentId = s.StudentId AND scm.Active = 1
      LEFT JOIN dbo.MasterCourse mc
        ON mc.CourseId = scm.CourseId

      GROUP BY
        s.StudentId,
        s.StudentFirstName,
        s.StudentLastName,
        s.RegistrationNumber,
        s.ContactNo,
        s.Active

      ORDER BY s.StudentId DESC
    `);

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


exports.updateStudent = async (req, res) => {
  try {
    const pool = await connectDB();
    const studentId = req.params.id;

    const request = pool.request();
    let keys = Object.keys(req.body);

    /* ================= DATE FIX ================= */

    if (req.body.Dob) {
      request.input("Dob", new Date(req.body.Dob));
    }

    // 🔥 USE CreatedOn instead of DateOfJoining
    if (req.body.DateOfJoining) {
      request.input("CreatedOn", new Date(req.body.DateOfJoining));
      keys.push("CreatedOn");
    }

    // ❌ Remove invalid column
    keys = keys.filter(k => k !== "DateOfJoining");

    /* ================= NORMAL FIELDS ================= */

    keys.forEach(k => {
      if (k !== "Dob" && k !== "CreatedOn") {
        request.input(k, req.body[k]);
      }
    });

    request.input("id", studentId);

    /* ================= FILE HANDLING ================= */

    if (req.files?.profile) {
      const ext = path.extname(req.files.profile[0].originalname);
      const fileName = `student_${studentId}${ext}`;

      fs.writeFileSync(
        path.join(profileDir, fileName),
        req.files.profile[0].buffer
      );

      request.input("ProfileImage", `~/images/UserProfileImages/ThumbImages/${fileName}`);
      keys.push("ProfileImage");
    }

    if (req.files?.document) {
      const ext = path.extname(req.files.document[0].originalname);
      const fileName = `student_${studentId}${ext}`;

      fs.writeFileSync(
        path.join(documentDir, fileName),
        req.files.document[0].buffer
      );

      request.input("DocumentImage", `~/images/UserDocumentImages/${fileName}`);
      keys.push("DocumentImage");
    }

    /* ================= FINAL QUERY ================= */

    const updateFields = [...new Set(keys)]
      .map(k => `${k}=@${k}`)
      .join(",");

    await request.query(`
      UPDATE dbo.StudentRegistration 
      SET ${updateFields}
      WHERE StudentId=@id
    `);

    res.json({ message: "Student Updated Successfully" });

  } catch (err) {
    console.error("UPDATE STUDENT ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};
exports.deleteStudentFile = async (req, res) => {
  try {
    const studentId = req.params.id;

    // Delete stored files if exist
    const pFile = `student_${studentId}.jpg`;
    if (fs.existsSync(path.join(profileDir, pFile))) fs.unlinkSync(path.join(profileDir, pFile));

    const dFile = `student_${studentId}.pdf`;
    if (fs.existsSync(path.join(documentDir, dFile))) fs.unlinkSync(path.join(documentDir, dFile));

    const pool = await connectDB();
    await pool.request().input("id", studentId).query("UPDATE dbo.StudentRegistration SET ProfileImage=NULL, DocumentImage=NULL WHERE StudentId=@id");
    res.json({ message: "Student files removed successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getStudentPhoto = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await connectDB();

    // DB se stored path lo
    const result = await pool.request()
      .input("id", id)
      .query("SELECT ProfileImage FROM dbo.StudentRegistration WHERE StudentId=@id");

    if (!result.recordset.length || !result.recordset[0].ProfileImage) {
      return res.status(404).json({ message: "Photo not found in DB" });
    }

    // DB me path is format me hota hai: "~/images/UserProfileImages/ThumbImages/xxx.jpg"
    let dbPath = result.recordset[0].ProfileImage;

    // "~/" remove karke actual server folder me convert karo
    if (dbPath.startsWith("~/")) {
      dbPath = dbPath.replace("~/", "");
    }

    const filePath = path.join(__dirname, "../", dbPath);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: "Photo file missing on server" });
    }

    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
exports.getStudentDocument = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("id", id)
      .query("SELECT DocumentImage FROM dbo.StudentRegistration WHERE StudentId=@id");

    if (!result.recordset.length || !result.recordset[0].DocumentImage) {
      return res.status(404).json({ message: "Document not found in DB" });
    }

    let dbPath = result.recordset[0].DocumentImage;

    // remove "~/" safely
    dbPath = dbPath.replace(/^~\//, "");

    // build absolute path correctly
    const filePath = path.resolve(__dirname, "..", dbPath);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({
        message: "Document file missing on server",
        pathTried: filePath
      });
    }

    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
exports.searchUser = async (req, res) => {
  try {
    const { query } = req.query;
    const pool = await connectDB();

    const result = await pool.request()
      .input("q", `%${query}%`)
      .query(`
        SELECT u.UserId, u.UserName, u.UserTypeId, u.EmployeeId, u.Password,
               s.RegistrationNumber as StudentRegNo,
               e.EmployeeName as TeacherName
        FROM dbo.UserDetail u
        LEFT JOIN dbo.StudentRegistration s ON u.UserName = s.RegistrationNumber
        LEFT JOIN dbo.EmployeeRegistration e ON u.EmployeeId = e.EmployeeId
        WHERE u.UserName LIKE @q OR s.RegistrationNumber LIKE @q OR e.EmployeeName LIKE @q;
      `);

    if (!result.recordset.length) {
      return res.status(404).json({ message: "No user found" });
    }

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
exports.resetPassword = async (req, res) => {
  try {
    const { userId } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ message: "Weak password" });
    }

    const pool = await connectDB();
    const hashed = await bcrypt.hash(newPassword, 10);

    const result = await pool.request()
      .input("Password", hashed)
      .input("UserId", userId)
      .query(`
        UPDATE dbo.UserDetail
        SET Password=@Password, UpdatedOn=GETDATE()
        WHERE UserId=@UserId AND Active=1
      `);

    res.json({ message: "Password reset successful" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// adminController.js
exports.getCourseAudit = async (req, res) => {
  try {
    const pool = await connectDB();

    /* ================= COURSE → TEACHER ================= */
    const teacherAudit = await pool.request().query(`
      SELECT
        fc.MapId,
        mc.CourseId,
        mc.CourseName,

        er.EmployeeId,
        er.EmployeeName,
        CASE 
          WHEN er.Active = 1 THEN 'Active'
          ELSE 'Deleted'
        END AS TeacherStatus,

        fc.AssignedOn AS TeacherAssignedOn

      FROM FacultyCourseMap fc
      INNER JOIN MasterCourse mc ON mc.CourseId = fc.CourseId
      LEFT JOIN EmployeeRegistration er ON er.EmployeeId = fc.EmployeeId

      ORDER BY fc.AssignedOn DESC
    `);

    /* ================= COURSE → STUDENTS ================= */
    const studentAudit = await pool.request().query(`
      SELECT
        mc.CourseId,
        mc.CourseName,

        COUNT(scm.StudentId) AS TotalStudents,
        SUM(CASE WHEN scm.Active = 1 THEN 1 ELSE 0 END) AS ActiveStudents,
        SUM(CASE WHEN scm.Active = 0 THEN 1 ELSE 0 END) AS RemovedStudents

      FROM MasterCourse mc
      LEFT JOIN StudentCourseMap scm ON scm.CourseId = mc.CourseId

      GROUP BY mc.CourseId, mc.CourseName
    `);

    /* ================= MERGE BOTH ================= */
    const studentMap = {};
    studentAudit.recordset.forEach(r => {
      studentMap[r.CourseId] = r;
    });

    const finalAudit = teacherAudit.recordset.map(t => ({
      ...t,
      TotalStudents: studentMap[t.CourseId]?.TotalStudents || 0,
      ActiveStudents: studentMap[t.CourseId]?.ActiveStudents || 0,
      RemovedStudents: studentMap[t.CourseId]?.RemovedStudents || 0,
    }));

    res.json(finalAudit);

  } catch (err) {
    console.error("COURSE AUDIT ERROR:", err);
    res.status(500).json({ message: err.message });
  }
};




exports.getFacultyWithoutCourse = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT EmployeeId, EmployeeName, DOJ, Gender
      FROM dbo.EmployeeRegistration
      WHERE EmployeeTypeId = 2 
        AND EmployeeId NOT IN (SELECT EmployeeId FROM dbo.FacultyCourseMap WHERE Active = 1);
    `);

    res.json({ count: result.recordset.length, faculty: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getStudentsWithoutCourse = async (req, res) => {
  try {
    const pool = await connectDB();
    const result = await pool.request().query(`
      SELECT StudentId, StudentFirstName, StudentLastName, RegistrationNumber, Gender
      FROM dbo.StudentRegistration
      WHERE StudentId NOT IN (SELECT StudentId FROM dbo.StudentCourseMap WHERE Active = 1);
    `);

    res.json({ count: result.recordset.length, students: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getStudentsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("cid", courseId)
      .query(`
        SELECT
          s.StudentId,
          s.StudentFirstName,
          s.StudentLastName,
          s.RegistrationNumber,
          s.ContactNo,
          scm.AssignedOn
        FROM dbo.StudentRegistration s
        JOIN dbo.StudentCourseMap scm
          ON scm.StudentId = s.StudentId
        WHERE scm.CourseId = @cid
          AND scm.Active = 1
          AND s.Active = 1
        ORDER BY scm.AssignedOn DESC
      `);

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};