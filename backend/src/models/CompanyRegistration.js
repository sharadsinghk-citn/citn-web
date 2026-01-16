const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('CompanyRegistration', {
    CompanyId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    CompanyName: {
      type: DataTypes.STRING(300),
      allowNull: false
    },
    WebSiteName: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    RegistrationNumber: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    NatureofBusiness: {
      type: DataTypes.STRING(200),
      allowNull: false
    },
    Tax: {
      type: DataTypes.DECIMAL(5,2),
      allowNull: true
    },
    Description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    Mobile: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    CompanyLogo: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    PhoneNo: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    Active: {
      type: DataTypes.INTEGER,
      allowNull: false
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
    tableName: 'CompanyRegistration',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_CompnayRegistration",
        unique: true,
        fields: [
          { name: "CompanyId" },
        ]
      },
    ]
  });
};
