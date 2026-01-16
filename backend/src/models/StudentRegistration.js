const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('StudentRegistration', {
    StudentId: {
      autoIncrement: true,
      type: DataTypes.INTEGER,
      allowNull: false,
      primaryKey: true
    },
    StudInitialCodeId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    RegistrationNumber: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    StudentFirstName: {
      type: DataTypes.STRING(200),
      allowNull: false
    },
    StudentLastName: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    Gender: {
      type: DataTypes.STRING(10),
      allowNull: true
    },
    Dob: {
      type: DataTypes.DATE,
      allowNull: true
    },
    Doj: {
      type: DataTypes.DATE,
      allowNull: true
    },
    Religion: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    Caste: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    FathersName: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    FathersMobileNo: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    MothersName: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    MothersMobileNo: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    BranchName: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    Address: {
      type: DataTypes.STRING(350),
      allowNull: true
    },
    City: {
      type: DataTypes.STRING(150),
      allowNull: true
    },
    State: {
      type: DataTypes.STRING(150),
      allowNull: true
    },
    Country: {
      type: DataTypes.STRING(150),
      allowNull: true
    },
    Pincode: {
      type: DataTypes.STRING(15),
      allowNull: true
    },
    ContactNo: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    EmailId: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    HighestQualification: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    QualificationYear: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    Percentage: {
      type: DataTypes.STRING(50),
      allowNull: true
    },
    RegistratoinFee: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    ProfileImage: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    DocumentImage: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    ReferenceBy: {
      type: DataTypes.STRING(150),
      allowNull: true
    },
    Status: {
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
    tableName: 'StudentRegistration',
    schema: 'dbo',
    timestamps: false,
    indexes: [
      {
        name: "PK_studentinfo",
        unique: true,
        fields: [
          { name: "StudentId" },
        ]
      },
    ]
  });
};
