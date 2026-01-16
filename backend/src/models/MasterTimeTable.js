const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('MasterTimeTable', {
    TimeTableId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    FromTime: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    ToTime: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    FromHour: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    FromMinute: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ToHour: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ToMinute: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    FromAMPM: {
      type: DataTypes.STRING(10),
      allowNull: true
    },
    ToAMPM: {
      type: DataTypes.STRING(10),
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
    tableName: 'MasterTimeTable',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_TimeTable",
        unique: true,
        fields: [
          { name: "TimeTableId" },
        ]
      },
    ]
  });
};
