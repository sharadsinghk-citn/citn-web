const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('StudentCourseFees', {
    StudentCourseFeesId: {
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
    CourseFees: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    Discount: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ModeofPayment: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    ChequeNo: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    ReceivedDate: {
      type: DataTypes.DATE,
      allowNull: true
    },
    RecievedBy: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    InstallmentNo: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    StudentCourseId: {
      type: DataTypes.INTEGER,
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
    tableName: 'StudentCourseFees',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_StudentCourseFees",
        unique: true,
        fields: [
          { name: "StudentCourseFeesId" },
        ]
      },
    ]
  });
};
