const { connectDB } = require("../config/db");

/**
 * STUDENT → CREATE ENROLLMENT
 */
exports.createEnrollment = async (req, res) => {
  try {
    const { courseId, name, phone, email, message } = req.body;

    if (!courseId || !name || !phone) {
      return res.status(400).json({ message: "Required fields missing" });
    }

    const pool = await connectDB();

    const result = await pool.request()
      .input("CourseId", courseId)
      .input("StudentName", name)
      .input("Phone", phone)
      .input("Email", email || null)
      .input("Message", message || null)
      .query(`
  INSERT INTO CourseEnrollments
    (CourseId, StudentName, Phone, Email, Message, Status)
  OUTPUT INSERTED.EnrollmentId
  VALUES
    (@CourseId, @StudentName, @Phone, @Email, @Message, 'pending')
`);


    res.status(201).json({
      message: "Enrollment submitted successfully",
      enrollmentId: result.recordset[0].EnrollmentId,
    });

  } catch (err) {
    console.error("Create Enrollment Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * ADMIN → FETCH ALL ENROLLMENTS
 */
exports.getAllEnrollments = async (req, res) => {
  try {
    const pool = await connectDB();

    // Optional ?limit=N — the admin dashboard only shows recent
    // enrollments, so it doesn't need the entire table.
    const limit = Math.min(parseInt(req.query.limit, 10) || 0, 500);
    const top = limit > 0 ? `TOP ${limit}` : "";

    const result = await pool.request().query(`
      SELECT ${top}
        EnrollmentId,
        CourseId,
        StudentName,
        Phone,
        Email,
        Message,
        Status,
        CreatedAt
      FROM CourseEnrollments
      ORDER BY CreatedAt DESC
    `);

    res.json(result.recordset);
  } catch (err) {
    console.error("Fetch Enrollments Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

/**
 * ADMIN → UPDATE STATUS
 */
exports.updateEnrollmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ message: "Status is required" });
    }

    const pool = await connectDB();

    await pool.request()
      .input("Status", status)
      .input("EnrollmentId", id)
      .query(`
        UPDATE CourseEnrollments
        SET Status = @Status
        WHERE EnrollmentId = @EnrollmentId
      `);

    res.json({ message: "Status updated successfully" });
  } catch (err) {
    console.error("Update Status Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};
