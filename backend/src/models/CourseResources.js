// backend/src/models/CourseResources.js
const Sequelize = require("sequelize");

module.exports = (sequelize, DataTypes) => {
  return sequelize.define("CourseResources", {
    ResourceId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ResourceFile: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    UploadedOn: {
      type: DataTypes.DATE,
      allowNull: true,
      defaultValue: Sequelize.fn("getdate")
    },
    Active: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 1
    }
  }, {
    sequelize,
    tableName: "CourseResources",
    schema: "dbo",
    timestamps: false,
    indexes: [
      {
        name: "PK_CourseResources",
        unique: true,
        fields: [{ name: "ResourceId" }]
      }
    ]
  });
};
