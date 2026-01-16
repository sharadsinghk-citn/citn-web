// backend/src/models/StudentCourseMap.js
module.exports = (sequelize, DataTypes) => {
  return sequelize.define("StudentCourseMap", {
    MapId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      primaryKey: true
    },
    StudentId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    AssignedOn: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    Active: {
      type: DataTypes.INTEGER,
      defaultValue: 1
    }
  }, {
    tableName: "StudentCourseMap",
    schema: "dbo",
    timestamps: false
  });
};
