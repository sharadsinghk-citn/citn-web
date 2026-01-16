const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('StudentMarksDetail', {
    MarksId: {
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
    ExamId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ExamFees: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ExamFeesDiscount: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    TotalExamFees: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    TheoryMaxMarks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    PracticalMaxMarks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    AssignmentMaxMarks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    VivaMaxMarks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    TheoryObtainMarks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    PracticaObtainMarks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    AssignmentObtainMarks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    VivaObtainMarks: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ExamDate: {
      type: DataTypes.DATE,
      allowNull: true
    },
    CheckedBy: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    Grade: {
      type: DataTypes.STRING(10),
      allowNull: true
    },
    Percentage: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    MaximumMarks: {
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
    tableName: 'StudentMarksDetail',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_StudentMarksDetails",
        unique: true,
        fields: [
          { name: "MarksId" },
        ]
      },
    ]
  });
};
