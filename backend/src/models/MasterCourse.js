const Sequelize = require("sequelize");

module.exports = function (sequelize, DataTypes) {
  return sequelize.define("MasterCourse", {
    CourseId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true,
    },
    CourseName: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    CourseFees: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    CourseDuration: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: "Duration in months",
    },
    CourseDescription: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    CoursePoster: {
      type: DataTypes.STRING(300),
      allowNull: true,
      comment: "Poster image filename",
    },
    BrochureFile: {
      type: DataTypes.STRING(300),
      allowNull: true,
    },
    OnWeb: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: 0,
      comment: "Show on website (1 = yes, 0 = no)",
    },
    Active: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
    },
    CreatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    CreatedOn: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: Sequelize.fn("getdate"),
    },
    UpdatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    UpdatedOn: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  }, {
    sequelize,
    tableName: "MasterCourse",
    schema: "dbo",
    timestamps: false,
  });
};
