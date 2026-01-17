const express = require("express");
const cors = require("cors");
const { connectDB } = require("./config/db");
const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");
const cookieParser = require("cookie-parser");
const tableRoutes = require("./routes/tableRoutes");
require("dotenv").config();

const path = require("path");
const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://192.168.29.27:3000",
    ],
    credentials: true,
  })
);

app.use(cookieParser());

(async () => {
  await connectDB();
})();

// Routes
app.use("/api/enrollments", require("./routes/enrollment"));
app.use("/api/auth", authRoutes);
app.use("/api/public", require("./routes/publicRoutes"));
app.use("/api/admin/tables", tableRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/fees", require("./routes/fees"));
app.use("/api/students", require("./routes/students"));
app.use("/api/teacher", require("./routes/teacher"));

// Static serving (LAN enabled)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/images", express.static(path.join(__dirname, "images")));
app.use(
  "/certificates",
  express.static(path.join(__dirname, "certificates/generated"))
);

console.log("Images served from:", path.join(__dirname, "images"));

app.listen(5000, "0.0.0.0", () => {
  console.log("✅ Server running on http://0.0.0.0:5000");
});
