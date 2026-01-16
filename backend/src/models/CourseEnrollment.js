module.exports = (sequelize, DataTypes) => {
  return sequelize.define("CourseEnrollment", {
    EnrollmentId: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    StudentName: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    Phone: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    Email: {
      type: DataTypes.STRING(100),
    },
    Message: {
      type: DataTypes.TEXT,
    },
    Status: {
      type: DataTypes.STRING(20),
      defaultValue: "new",
    },
  }, {
    tableName: "CourseEnrollments",
    timestamps: false,
  });
};
