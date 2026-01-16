// backend/src/controllers/teacherController.js
const path = require("path");
const fs = require("fs");
const { connectDB } = require("../config/db");
const sql = require("mssql"); // 👈 ADD THIS

// folders for course resources / assignments
const courseResDir = path.join(__dirname, "../uploads/course-resources");
const assignmentDir = path.join(__dirname, "../uploads/assignments");

if (!fs.existsSync(courseResDir)) fs.mkdirSync(courseResDir, { recursive: true });
if (!fs.existsSync(assignmentDir)) fs.mkdirSync(assignmentDir, { recursive: true });


// Fetch attendance history for a student & course
exports.getAttendanceHistory = async (req, res) => {
  try {
    const { studentId, courseId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .query(`
        SELECT AttendanceId, AttendanceDate, Checked, CheckInTime, CheckOutTime
        FROM dbo.StudentAttendance
        WHERE StudentId = @StudentId AND CourseId = @CourseId
        ORDER BY AttendanceDate DESC
      `);

    res.json({ records: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// Fetch exams for a course (Teacher)
exports.getExamsByCourse = async (req, res) => {
  try {
    const { courseId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("cid", sql.Int, Number(courseId)) // ✅ FIX
      .query(`
        SELECT
          ExamId,
          ExamName,
          TheoryMaxMarks,
          PracticalMaxMarks,
          AssignmentMaxMarks,
          VivaMaxMarks
        FROM dbo.MasterExam
        WHERE CourseId = @cid
        ORDER BY ExamName
      `);

    res.json({
      count: result.recordset.length,
      exams: result.recordset,
    });
  } catch (err) {
    console.error("Get exams error:", err);
    res.status(500).json({ message: err.message });
  }
};



// Fetch teacher profile after login
exports.getTeacherProfile = async (req, res) => {
  try {
    const pool = await connectDB();
    const teacherId = req.user.EmployeeId; // JWT se aayegi

    const result = await pool.request()
      .input("id", teacherId)
      .query("SELECT * FROM dbo.EmployeeRegistration WHERE EmployeeId = @id");

    if (!result.recordset.length) {
      return res.status(404).json({ message: "Teacher not found" });
    }

    res.json(result.recordset[0]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};



// Update attendance for student
exports.markAttendance = async (req, res) => {
  try {
    const { studentId, courseId } = req.params;
    const { checked, checkIn, checkOut } = req.body;

    const pool = await connectDB();
    await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .input("Checked", checked)
      .input("CheckInTime", checkIn)
      .input("CheckOutTime", checkOut)
      .query("INSERT INTO dbo.StudentAttendance (StudentId, CourseId, AttendanceDate, Checked, CheckInTime, CheckOutTime, CreatedOn) VALUES (@StudentId, @CourseId, GETDATE(), @Checked, @CheckInTime, @CheckOutTime, GETDATE())");

    res.json({ message: "Attendance marked successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Update marks
exports.updateMarks = async (req, res) => {
  try {
    const { studentId, courseId, examId } = req.params;
    const { theory, practical, assignment, viva, percentage, grade } = req.body;

    const pool = await connectDB();
    await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .input("ExamId", examId)
      .input("Theory", theory || 0)
      .input("Practical", practical || 0)
      .input("Assignment", assignment || 0)
      .input("Viva", viva || 0)
      .input("Percentage", percentage || "0")
      .input("Grade", grade || null)
      .query("INSERT INTO dbo.StudentMarksDetail (StudentId, CourseId, ExamId, TheoryObtainMarks, PracticaObtainMarks, AssignmentObtainMarks, VivaObtainMarks, Percentage, Grade, CreatedOn) VALUES (@StudentId, @CourseId, @ExamId, @Theory, @Practical, @Assignment, @Viva, @Percentage, @Grade, GETDATE())");

    res.json({ message: "Marks updated successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// Fetch all course resources
exports.getCourseResources = async (req, res) => {
  try {
    const { courseId } = req.params;
    const pool = await connectDB();
    const result = await pool.request()
      .input("id", courseId)
      .query("SELECT * FROM dbo.CourseResources WHERE CourseId=@id AND Active=1");

    res.json(result.recordset);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};



// in teacherController.js
exports.upsertMarks = async (req, res) => {

  console.log("HEADERS:", req.headers);
  console.log("BODY:", req.body);

  try {
    const { studentId, courseId, examId } = req.params;
    const { theory, practical, assignment, viva, percentage, grade } = req.body;

    const teacherId = req.user.EmployeeId; // 👈 from JWT
    const pool = await connectDB();

    /* 1️⃣ Fetch Teacher Name */
    const teacherResult = await pool.request()
      .input("eid", teacherId)
      .query(`
        SELECT 
      EmployeeName AS TeacherName
        FROM dbo.EmployeeRegistration
        WHERE EmployeeId = @eid
      `);

    if (!teacherResult.recordset.length) {
      return res.status(404).json({ message: "Teacher not found" });
    }

    const checkedBy = teacherResult.recordset[0].TeacherName;

    /* 2️⃣ UPSERT Marks */
    await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .input("ExamId", examId)
      .input("Theory", theory || 0)
      .input("Practical", practical || 0)
      .input("Assignment", assignment || 0)
      .input("Viva", viva || 0)
      .input("Percentage", percentage || "0")
      .input("Grade", grade || null)
      .input("CheckedBy", checkedBy)
      .input("TeacherId", teacherId)
      .query(`
       DECLARE @Now DATETIME = GETDATE();

IF EXISTS (
  SELECT 1 FROM dbo.StudentMarksDetail 
  WHERE StudentId=@StudentId 
    AND CourseId=@CourseId 
    AND ExamId=@ExamId
)
BEGIN
  UPDATE dbo.StudentMarksDetail
  SET 
    TheoryObtainMarks      = @Theory,
    PracticaObtainMarks    = @Practical,
    AssignmentObtainMarks  = @Assignment,
    VivaObtainMarks        = @Viva,
    Percentage             = @Percentage,
    Grade                  = @Grade,
    CheckedBy              = @CheckedBy,
    ExamDate               = @Now,
    UpdatedBy              = @TeacherId,
    UpdatedOn              = @Now
  WHERE StudentId=@StudentId 
    AND CourseId=@CourseId 
    AND ExamId=@ExamId;
END
ELSE
BEGIN
  INSERT INTO dbo.StudentMarksDetail (
    StudentId, CourseId, ExamId,
    TheoryObtainMarks, PracticaObtainMarks,
    AssignmentObtainMarks, VivaObtainMarks,
    Percentage, Grade, CheckedBy,
    ExamDate,
    CreatedBy, CreatedOn,
    Active
  )
  VALUES (
    @StudentId, @CourseId, @ExamId,
    @Theory, @Practical, @Assignment, @Viva,
    @Percentage, @Grade, @CheckedBy,
    @Now,
    @TeacherId, @Now,
    1
  );
END

      `);

    res.json({
      message: "Marks saved/updated successfully",
      checkedBy
    });
  } catch (err) {
    console.error("Upsert Marks Error:", err);
    res.status(500).json({ message: err.message });
  }
};

// Fetch existing marks (Teacher)
exports.getStudentMarks = async (req, res) => {
  try {
    const { studentId, courseId, examId } = req.params;
    const pool = await connectDB();

    const result = await pool.request()
      .input("StudentId", studentId)
      .input("CourseId", courseId)
      .input("ExamId", examId)
      .query(`
        SELECT TOP 1
          TheoryObtainMarks,
          PracticaObtainMarks,
          AssignmentObtainMarks,
          VivaObtainMarks,
          Percentage,
          Grade
        FROM dbo.StudentMarksDetail
        WHERE
          StudentId = @StudentId
          AND CourseId = @CourseId
          AND ExamId = @ExamId
        ORDER BY CreatedOn DESC
      `);

    if (!result.recordset.length) {
      return res.json({ exists: false });
    }

    res.json({
      exists: true,
      marks: result.recordset[0],
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};



exports.editAttendance = async (req, res) => {
  try {
    const { attendanceId } = req.params;
    const { checked, checkIn, checkOut } = req.body;
    const pool = await connectDB();

    await pool.request()
      .input("AttendanceId", attendanceId)
      .input("Checked", checked)
      .input("CheckInTime", checkIn)
      .input("CheckOutTime", checkOut)
      .query(`
        UPDATE dbo.StudentAttendance
        SET Checked=@Checked, CheckInTime=@CheckInTime, CheckOutTime=@CheckOutTime, UpdatedOn=GETDATE()
        WHERE AttendanceId=@AttendanceId;
      `);

    res.json({ message: "Attendance updated successfully" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getEnrolledStudentsForMyCourse = async (req, res) => {
  try {
    const pool = await connectDB();
    const teacherId = req.user.EmployeeId;

    const result = await pool.request()
      .input("tid", teacherId)
      .query(`
        SELECT s.StudentId, s.StudentFirstName, s.StudentLastName, s.RegistrationNumber, scm.AssignedOn, scm.Active
        FROM dbo.StudentRegistration s
        JOIN dbo.StudentCourseMap scm ON scm.StudentId = s.StudentId
        JOIN dbo.FacultyCourseMap fcm ON fcm.CourseId = scm.CourseId
        WHERE fcm.EmployeeId = @tid AND scm.Active = 1 AND fcm.Active = 1;
      `);

    res.json({ count: result.recordset.length, students: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Fetch teacher assigned courses
exports.getAssignedCourses = async (req, res) => {
  try {
    const teacherId = req.user.EmployeeId;
    const pool = await connectDB();

    const result = await pool.request()
      .input("id", teacherId)
      .query(`
        SELECT mc.CourseId, mc.CourseName
        FROM dbo.MasterCourse mc
        WHERE mc.CourseId IN (
            SELECT CourseId FROM dbo.FacultyCourseMap 
            WHERE EmployeeId = @id AND Active = 1
        )
      `);

    res.json({ count: result.recordset.length, courses: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Teacher ke enrolled courses ke resources
exports.getMyCourseResources = async (req, res) => {
  try {
    const teacherId = req.user.EmployeeId;
    const pool = await connectDB();

    const result = await pool.request()
      .input("tid", teacherId)
      .query(`
        SELECT cr.ResourceId, cr.CourseId, cr.ResourceFile, cr.UploadedOn, mc.CourseName
        FROM dbo.CourseResources cr
        JOIN dbo.MasterCourse mc ON mc.CourseId = cr.CourseId
        WHERE cr.CourseId IN (
            SELECT CourseId FROM dbo.FacultyCourseMap 
            WHERE EmployeeId = @tid AND Active = 1
        )
        ORDER BY cr.UploadedOn DESC
      `);

    res.json({ count: result.recordset.length, resources: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Teacher ke enrolled courses ke assignments
exports.getMyCourseAssignments = async (req, res) => {
  try {
    const teacherId = req.user.EmployeeId;
    const pool = await connectDB();

    const result = await pool.request()
      .input("tid", teacherId)
      .query(`
        SELECT ca.AssignmentId, ca.CourseId, ca.AssignmentFile, ca.UploadedOn, mc.CourseName
        FROM dbo.CourseAssignments ca
        JOIN dbo.MasterCourse mc ON mc.CourseId = ca.CourseId
        WHERE ca.CourseId IN (
            SELECT CourseId FROM dbo.FacultyCourseMap 
            WHERE EmployeeId = @tid AND Active = 1
        )
        ORDER BY ca.UploadedOn DESC
      `);

    res.json({ count: result.recordset.length, assignments: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Upload resource for my course (Teacher only)
exports.uploadCourseResource = async (req, res) => {
  try {
    const teacherId = req.user.EmployeeId;
    const { courseId } = req.params;
    if (!req.file) return res.status(400).json({ message: "No resource file uploaded" });

    const pool = await connectDB();

    // check if teacher has this course assigned
    const allowed = await pool.request()
      .input("tid", teacherId)
      .input("cid", courseId)
      .query("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId=@tid AND CourseId=@cid AND Active=1");

    if (!allowed.recordset.length) {
      return res.status(403).json({ message: "You do not have this course assigned" });
    }

    const fileName = `resource_${courseId}_${Date.now()}${path.extname(req.file.originalname)}`;
    fs.writeFileSync(path.join(courseResDir, fileName), req.file.buffer);

    await pool.request()
      .input("cid", courseId)
      .input("file", fileName)
      .query("INSERT INTO dbo.CourseResources (CourseId, ResourceFile, UploadedOn, Active) VALUES (@cid, @file, GETDATE(), 1)");

    res.json({ message: "Resource uploaded", fileName });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Upload assignment for my course (Teacher only)
exports.uploadAssignment = async (req, res) => {
  try {
    const teacherId = req.user.EmployeeId;
    const { courseId } = req.params;
    if (!req.file) return res.status(400).json({ message: "No assignment file uploaded" });

    const pool = await connectDB();

    const allowed = await pool.request()
      .input("tid", teacherId)
      .input("cid", courseId)
      .query("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId=@tid AND CourseId=@cid AND Active=1");

    if (!allowed.recordset.length) {
      return res.status(403).json({ message: "You do not have this course assigned" });
    }

    const fileName = `assignment_${courseId}_${Date.now()}${path.extname(req.file.originalname)}`;
    fs.writeFileSync(path.join(assignmentDir, fileName), req.file.buffer);

    await pool.request()
      .input("cid", courseId)
      .input("file", fileName)
      .query("INSERT INTO dbo.CourseAssignments (CourseId, AssignmentFile, UploadedOn, Active) VALUES (@cid, @file, GETDATE(), 1)");

    res.json({ message: "Assignment uploaded", fileName });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Update/Delete resource or assignment for my course
exports.updateCourseResource = async (req, res) => {
  try {
    const teacherId = req.user.EmployeeId;
    const { resourceId, courseId } = req.body;
    const pool = await connectDB();

    const allowed = await pool.request()
      .input("tid", teacherId)
      .input("cid", courseId)
      .query("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId=@tid AND CourseId=@cid AND Active=1");

    if (!allowed.recordset.length) {
      return res.status(403).json({ message: "Course not assigned to you" });
    }

    await pool.request()
      .input("file", req.body.ResourceFile)
      .input("id", resourceId)
      .query("UPDATE dbo.CourseResources SET ResourceFile=@file, UploadedOn=GETDATE() WHERE ResourceId=@id");

    res.json({ message: "Resource updated" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};exports.deleteCourseResource = async (req, res) => {
  try {
    const teacherId = req.user?.EmployeeId;
    if (!teacherId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { resourceId, courseId } = req.params;
    const pool = await connectDB();

    /* 1️⃣ Check teacher-course mapping */
    const allowed = await pool.request()
      .input("tid", teacherId)
      .input("cid", courseId)
      .query(`
        SELECT 1 
        FROM dbo.FacultyCourseMap 
        WHERE EmployeeId=@tid 
          AND CourseId=@cid 
          AND Active=1
      `);

    if (!allowed.recordset.length) {
      return res.status(403).json({ message: "Course not assigned to you" });
    }

    /* 2️⃣ Get resource file name BEFORE delete */
    const resourceResult = await pool.request()
      .input("id", resourceId)
      .query(`
        SELECT ResourceFile 
        FROM dbo.CourseResources 
        WHERE ResourceId=@id
      `);

    if (!resourceResult.recordset.length) {
      return res.status(404).json({ message: "Resource not found" });
    }

    const fileName = resourceResult.recordset[0].ResourceFile;
    const filePath = path.join(courseResDir, fileName);

    /* 3️⃣ Hard delete from DB */
    await pool.request()
      .input("id", resourceId)
      .query(`
        DELETE FROM dbo.CourseResources 
        WHERE ResourceId=@id
      `);

    /* 4️⃣ Delete file from disk */
    if (fileName && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.json({ message: "Resource deleted permanently" });

  } catch (err) {
    console.error("DELETE RESOURCE ERROR:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
};



exports.deleteCourseAssignment = async (req, res) => {
  try {
    const teacherId = req.user.EmployeeId;
    const { assignmentId, courseId } = req.body;
    const pool = await connectDB();

    const allowed = await pool.request()
      .input("tid", teacherId)
      .input("cid", courseId)
      .query("SELECT 1 FROM dbo.FacultyCourseMap WHERE EmployeeId=@tid AND CourseId=@cid AND Active=1");

    if (!allowed.recordset.length) {
      return res.status(403).json({ message: "Course not assigned to you" });
    }

    await pool.request()
      .input("id", assignmentId)
      .query("UPDATE dbo.CourseAssignments SET Active=0 WHERE AssignmentId=@id");

    res.json({ message: "Assignment deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};