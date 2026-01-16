const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
  console.log("🔑 VERIFY SECRET:", process.env.JWT_SECRET);
  console.log("🔎 AUTH HEADER:", req.headers.authorization);
  console.log("🍪 COOKIES:", req.cookies);

  const token =
    req.headers.authorization?.split(" ")[1] ||
    req.cookies?.token;

  if (!token) {
    return res.status(401).json({ message: "No token provided" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("✅ TOKEN DECODED:", decoded);

    req.user = decoded;
    next();
  } catch (err) {
    console.log("❌ JWT VERIFY ERROR:", err.name, err.message);
    return res.status(401).json({
      message: err.message,
      name: err.name,
    });
  }
};
