const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('MasterInstallmentOption', {
    InstallmentOptionId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    InstallmentOptionName: {
      type: DataTypes.STRING(200),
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
    tableName: 'MasterInstallmentOption',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_MasterInstallmentOption",
        unique: true,
        fields: [
          { name: "InstallmentOptionId" },
        ]
      },
    ]
  });
};
