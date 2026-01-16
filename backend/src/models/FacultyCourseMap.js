// backend/src/models/FacultyCourseMap.js
module.exports = (sequelize, DataTypes) => {
  return sequelize.define("FacultyCourseMap", {
    MapId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      primaryKey: true
    },
    CourseId: DataTypes.INTEGER,
    EmployeeId: DataTypes.INTEGER,
    AssignedOn: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW
    },
    Active: {
      type: DataTypes.INTEGER,
      defaultValue: 1
    }
  }, {
    tableName: "FacultyCourseMap",
    schema: "dbo",
    timestamps: false
  });
};
