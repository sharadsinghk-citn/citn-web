const Sequelize = require("sequelize");

module.exports = function (sequelize, DataTypes) {
  return sequelize.define("UserDetail", {
    UserId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    UserName: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    Password: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    UserTypeId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    AddPermission: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    EditPermission: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    DeletePermission: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ViewPermission: {
      type: DataTypes.INTEGER,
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
      defaultValue: Sequelize.fn("getdate")
    },
    UpdatedBy: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    UpdatedOn: {
      type: DataTypes.DATE,
      allowNull: true
    },
    EmployeeId:{
      type: DataTypes.INTEGER,
      allowNull: true
    },

    // Backend role mapping without DB column
    Role: {
      type: DataTypes.VIRTUAL,
      get() {
        const type = this.getDataValue("UserTypeId");
        if (type === 1) return "admin";
        if (type === 2) return "teacher";
        if (type === 3) return "student";
        return "guest";
      }
    }
  }, {
    sequelize,
    tableName: "UserDetail",
    schema: "dbo",
    timestamps: false
  });
};
