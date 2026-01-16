const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('StudentAttendance', {
    AttendanceId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    StudentId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    AttendanceDate: {
      type: DataTypes.DATE,
      allowNull: true
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    TimeTableId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    Checked: {
      type: DataTypes.BOOLEAN,
      allowNull: true
    },
    CheckInTime: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    CheckOutTime: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    Active: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    CreatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    CreatedOn: {
      type: DataTypes.DATE,
      allowNull: true,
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
    tableName: 'StudentAttendance',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_StudentAttendance",
        unique: true,
        fields: [
          { name: "AttendanceId" },
        ]
      },
    ]
  });
};
