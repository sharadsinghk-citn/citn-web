const express = require("express");
const cors = require("cors");
const compression = require("compression");
const { connectDB } = require("./config/db");
const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");
const cookieParser = require("cookie-parser");
const tableRoutes = require("./routes/tableRoutes");
require("dotenv").config();

const path = require("path");
const app = express();

/* ---------------- MIDDLEWARE ---------------- */

// 🗜️ Gzip compression — large JSON lists (students, certificates,
// enrollments) shrink ~90%+. Tiny responses (<1KB) are not compressed.
app.use(compression({ threshold: 1024 }));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/**
 * ✅ CORS CONFIG
 * Allows:
 *  - citn.in
 *  - www.citn.in
 *  - app.citn.in
 *  - any *.citn.in
 *  - localhost + LAN for development
 */
const allowedOrigins = [
  /^https?:\/\/(.*\.)?citn\.in$/,     // citn.in & all subdomains
  /^http:\/\/localhost:\d+$/,         // localhost any port
  /^http:\/\/127\.0\.0\.1:\d+$/,       // loopback
  /^http:\/\/192\.168\.\d+\.\d+:\d+$/, // LAN
  /^https:\/\/.*\.e2b\.app$/,
];

app.use(
  cors({
    origin: function (origin, callback) {
      // allow server-to-server, postman, curl
      if (!origin) return callback(null, true);

      const isAllowed = allowedOrigins.some((regex) =>
        regex.test(origin)
      );

      if (isAllowed) {
        callback(null, true);
      } else {
        callback(new Error("❌ CORS blocked for origin: " + origin));
      }
    },
    credentials: true
  })
);

app.use(cookieParser());

/* ---------------- DB CONNECT ---------------- */

(async () => {
  try {
    await connectDB();
    console.log("✅ Database connected");
    const { ensureCmsSchema } = require("./scripts/ensureCmsSchema");
    await ensureCmsSchema();
    console.log("✅ CMS schema ready");
    const { ensureCertificateSchema } = require("./scripts/ensureCertificateSchema");
    await ensureCertificateSchema();
    console.log("✅ Certificate schema ready");
    const { ensureCommunicationSchema } = require("./scripts/ensureCommunicationSchema");
    await ensureCommunicationSchema();
    console.log("✅ Communication schema ready");
    const { ensurePerformanceIndexes } = require("./scripts/ensurePerformanceIndexes");
    await ensurePerformanceIndexes();
    console.log("✅ Performance indexes ready");
  } catch (err) {
    console.error("❌ DB connection failed:", err.message);
    process.exit(1);
  }
})();

/* ---------------- ROUTES ---------------- */

app.use("/api/enrollments", require("./routes/enrollment"));
app.use("/api/auth", authRoutes);
app.use("/api/public", require("./routes/publicRoutes"));
app.use("/api/admin/communication", require("./routes/communication"));
app.use("/api/admin/biometric", require("./routes/biometric"));
app.use("/api/admin/tables", tableRoutes);
app.use("/api/admin/cms", require("./routes/cms"));
app.use("/api/admin", adminRoutes);
app.use("/api/fees", require("./routes/fees"));
app.use("/api/students", require("./routes/students"));
app.use("/api/teacher", require("./routes/teacher"));

/* ---------------- STATIC FILES ---------------- */
// Cache headers: browsers keep static assets instead of re-downloading
// them on every navigation (big win for a single self-hosted server).
// Generated certificate files have unique timestamped names → safe to
// cache long-term.

app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), { maxAge: "1d" })
);
app.use(
  "/images",
  express.static(path.join(__dirname, "images"), { maxAge: "1d" })
);
app.use(
  "/certificates",
  express.static(path.join(__dirname, "certificates/generated"), {
    maxAge: "7d",
    immutable: true,
  })
);

/* ---------------- SERVER ---------------- */

const PORT = process.env.PORT || 5000;
// HOST defaults to 0.0.0.0 (unchanged). Set HOST=127.0.0.1 to accept only local connections.
const HOST = process.env.HOST || "0.0.0.0";

app.listen(PORT, HOST, () => {
  console.log(`✅ Server running on http://${HOST}:${PORT}`);
  // Optional biometric auto-sync (BIOMETRIC_SYNC_ENABLED=true). Off by default.
  require("./services/biometric/biometricScheduler").startBiometricScheduler();
  require("./services/biometric/deviceJobService").startDevicePushScheduler();
});
