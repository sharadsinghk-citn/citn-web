const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('CompanyBankDetails', {
    BankDetailId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    BankName: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    AccountHolderName: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    AccountNumber: {
      type: DataTypes.STRING(150),
      allowNull: true
    },
    IFSCCode: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    BankAddress: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    PhoneNumber: {
      type: DataTypes.STRING(50),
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
    tableName: 'CompanyBankDetails',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_CompanyBankDetails",
        unique: true,
        fields: [
          { name: "BankDetailId" },
        ]
      },
    ]
  });
};
