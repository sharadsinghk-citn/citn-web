const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('ItemExpenceList', {
    ExpenceId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    ItemId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    ItemPurchaseFrom: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    ItemAmount: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    PurchaseDate: {
      type: DataTypes.DATE,
      allowNull: true
    },
    PurchaseBy: {
      type: DataTypes.STRING(200),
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
    tableName: 'ItemExpenceList',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_ItemPurchaseList",
        unique: true,
        fields: [
          { name: "ExpenceId" },
        ]
      },
    ]
  });
};
