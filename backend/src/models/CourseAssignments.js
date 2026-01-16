// backend/src/models/CourseAssignments.js
const Sequelize = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  return sequelize.define("CourseAssignments", {
    AssignmentId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    AssignmentFile: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    UploadedOn: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: Sequelize.fn("getdate")
    }
  }, {
    sequelize,
    tableName: "CourseAssignments",
    schema: "dbo",
    timestamps: false,
    indexes: [
      {
        name: "PK_CourseAssignments",
        unique: true,
        fields: [{ name: "AssignmentId" }]
      }
    ]
  });
};
