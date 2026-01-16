const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('MasterDesignation', {
    DesignationId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    DesignationName: {
      type: DataTypes.STRING(300),
      allowNull: false
    },
    PostTypeId: {
      type: DataTypes.INTEGER,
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
    tableName: 'MasterDesignation',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_MasterDesignation",
        unique: true,
        fields: [
          { name: "DesignationId" },
        ]
      },
    ]
  });
};
