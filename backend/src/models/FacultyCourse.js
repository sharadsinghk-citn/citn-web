const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('FacultyCourse', {
    FacultyCourseId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    EmployeeId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    TimeTableId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    RoomNo: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    Active: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    CreatedBy: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    CreatedOn: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: Sequelize.Sequelize.fn('getdate')
    },
    UpdatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    UpdatedOn: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'FacultyCourse',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_FacultyTimeTable",
        unique: true,
        fields: [
          { name: "FacultyCourseId" },
        ]
      },
    ]
  });
};
