const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('StudentInitialCode', {
    StudInitialCodeId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    StudInitialCode: {
      type: DataTypes.STRING(100),
      allowNull: false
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
    tableName: 'StudentInitialCode',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_StudentInitialCode",
        unique: true,
        fields: [
          { name: "StudInitialCodeId" },
        ]
      },
    ]
  });
};
