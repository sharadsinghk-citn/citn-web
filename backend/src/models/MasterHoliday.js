const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('MasterHoliday', {
    HolidayId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    HolidayName: {
      type: DataTypes.STRING(200),
      allowNull: false
    },
    HolidayDate: {
      type: DataTypes.DATE,
      allowNull: false
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: false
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
    tableName: 'MasterHoliday',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_MasterHoliday_1",
        unique: true,
        fields: [
          { name: "HolidayId" },
        ]
      },
    ]
  });
};
