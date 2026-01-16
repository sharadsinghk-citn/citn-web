const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('StudentLeave', {
    StudentLeaveId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    StudentId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    LeaveTypeId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    LeaveFrom: {
      type: DataTypes.DATE,
      allowNull: true
    },
    LeaveTo: {
      type: DataTypes.DATE,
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
    tableName: 'StudentLeave',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_StudentLeave",
        unique: true,
        fields: [
          { name: "StudentLeaveId" },
        ]
      },
    ]
  });
};
