const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('MasterAddress', {
    AddressId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    Address: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    City: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    Country: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    PostCode: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    Latitude: {
      type: DataTypes.DECIMAL(18,9),
      allowNull: true
    },
    Longitude: {
      type: DataTypes.DECIMAL(18,9),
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
      allowNull: true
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
    tableName: 'MasterAddress',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_MasterAddress",
        unique: true,
        fields: [
          { name: "AddressId" },
        ]
      },
    ]
  });
};
