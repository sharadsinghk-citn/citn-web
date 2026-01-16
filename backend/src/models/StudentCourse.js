const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('StudentCourse', {
    StudentCourseId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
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
    Duration: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    Fees: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    Discount: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    TotalFee: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    TotalInstallment: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    InstallmentOption: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    FeesPerMonth: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    StudentTimeTableId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    CourseCompleted: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    CourseCompletionDate: {
      type: DataTypes.DATE,
      allowNull: true
    },
    CertificateIssue: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    CertificateIssueDate: {
      type: DataTypes.DATE,
      allowNull: true
    },
    CertificateIssueBy: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    Active: {
      type: DataTypes.INTEGER,
      allowNull: true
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
    tableName: 'StudentCourse',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_StudentCourse",
        unique: true,
        fields: [
          { name: "StudentCourseId" },
        ]
      },
    ]
  });
};
