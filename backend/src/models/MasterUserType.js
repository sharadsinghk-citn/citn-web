const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('MasterUserType', {
    UserTypeId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    UserTypeName: {
      type: DataTypes.STRING(200),
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'MasterUserType',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_MasterUserType",
        unique: true,
        fields: [
          { name: "UserTypeId" },
        ]
      },
    ]
  });
};
