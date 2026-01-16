const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { connectDB } = require("../config/db");

const router = express.Router();

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password)
      return res.status(400).json({ message: "Username & password required" });

    const pool = await connectDB();

    const result = await pool.request()
      .input("UserName", username.trim())
      .query(`
        SELECT 
          UserId,
          UserName,
          UserTypeId,
          Password,
          StudentId,
          EmployeeId
        FROM dbo.UserDetail
        WHERE UserName = @UserName AND Active = 1
      `);

    if (!result.recordset.length)
      return res.status(401).json({ message: "User not found" });

    const user = result.recordset[0];

    const match = await bcrypt.compare(password, user.Password);
    if (!match)
      return res.status(401).json({ message: "Invalid credentials" });

    // 🔥 Resolve role secretly
    let role = "student";
    if (user.UserTypeId === 1) role = "admin";
    if (user.UserTypeId === 2) role = "teacher";
console.log("🔑 SIGN SECRET:", process.env.JWT_SECRET);

    const token = jwt.sign(
      {
        UserId: user.UserId,
        UserName: user.UserName,
        UserTypeId: user.UserTypeId,
        role,
        StudentId: user.StudentId || null,
        EmployeeId: user.EmployeeId || null
      },
      
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );
    console.log("🔑 SIGN SECRET:", process.env.JWT_SECRET);


    res.json({
      message: "Login successful",
      token,
      role
    });

  } catch (err) {
    res.status(500).json({ message: "Server error", error: err.message });
  }
});

module.exports = router;
