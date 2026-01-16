const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('MasterExam', {
    ExamId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    ExamName: {
      type: DataTypes.STRING(200),
      allowNull: false
    },
    CourseId: {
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
    ExamFees: {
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
    tableName: 'MasterExam',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_MasterExam",
        unique: true,
        fields: [
          { name: "ExamId" },
        ]
      },
    ]
  });
};
