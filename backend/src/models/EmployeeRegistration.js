const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('EmployeeRegistration', {
    EmployeeId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    EmpInitialCodeId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    EmpCode: {
      type: DataTypes.STRING(100),
      allowNull: false
    },
    EmployeeName: {
      type: DataTypes.STRING(200),
      allowNull: false
    },
    DOB: {
      type: DataTypes.DATE,
      allowNull: true
    },
    DOJ: {
      type: DataTypes.DATE,
      allowNull: false
    },
    FathersName: {
      type: DataTypes.STRING(150),
      allowNull: false
    },
    Gender: {
      type: DataTypes.STRING(10),
      allowNull: false
    },
    EmployeeTypeId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    PostTypeId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    DesignationId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    Salary: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    Married: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    PresentAddress: {
      type: DataTypes.STRING(500),
      allowNull: false
    },
    PermanentAddress: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    MobileNo: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    ResidenceMobileNo: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    EmailId: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    ProfileImage: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    DocumentImage: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    EducationQualification: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    ProfessionalQualification: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    TotalExperience: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    ReferenceBy: {
      type: DataTypes.STRING(150),
      allowNull: true
    },
    LastWorkingPlace: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    Status: {
      type: DataTypes.INTEGER,
      allowNull: true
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
      allowNull: false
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
    tableName: 'EmployeeRegistration',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_EmployeeRegistration",
        unique: true,
        fields: [
          { name: "EmployeeId" },
        ]
      },
    ]
  });
};
