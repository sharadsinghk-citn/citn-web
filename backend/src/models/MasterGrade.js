const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('MasterGrade', {
    GradeId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    GradeTypeName: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    GradeName: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    GradeFrom: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    GradeTo: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    CourseId: {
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
    tableName: 'MasterGrade',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_MasterGrade",
        unique: true,
        fields: [
          { name: "GradeId" },
        ]
      },
    ]
  });
};
