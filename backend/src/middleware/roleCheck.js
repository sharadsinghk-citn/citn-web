// backend/src/middleware/rolecheck.js
module.exports = function roleCheck(...allowedRoles) {
  return (req, res, next) => {

    // 🔴 VERY IMPORTANT SAFETY CHECK
    if (!req.user) {
      return res.status(401).json({
        message: "Unauthorized: User not authenticated"
      });
    }

    const userType = req.user.UserTypeId;

    if (!userType) {
      return res.status(401).json({
        message: "Unauthorized: UserTypeId missing in token"
      });
    }

    const roleMap = {
      1: "admin",
      2: "teacher",
      3: "student",
    };

    const userRole = roleMap[userType];

    if (!userRole) {
      return res.status(403).json({
        message: "Invalid user role"
      });
    }

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        message: `Access denied for role: ${userRole}`
      });
    }

    next();
  };
};
