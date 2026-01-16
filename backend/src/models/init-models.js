var DataTypes = require("sequelize").DataTypes;
var _CompanyBankDetails = require("./CompanyBankDetails");
var _CompanyRegistration = require("./CompanyRegistration");
var _EmployeeInitialCode = require("./EmployeeInitialCode");
var _EmployeeRegistration = require("./EmployeeRegistration");
var _FacultyCourse = require("./FacultyCourse");
var _ItemExpenceList = require("./ItemExpenceList");
var _LinkStudentCourse = require("./LinkStudentCourse");
var _MasterAddress = require("./MasterAddress");
var _MasterCourse = require("./MasterCourse");
var _MasterDesignation = require("./MasterDesignation");
var _MasterEmployeeType = require("./MasterEmployeeType");
var _MasterExam = require("./MasterExam");
var _MasterGrade = require("./MasterGrade");
var _MasterHoliday = require("./MasterHoliday");
var _MasterInstallmentOption = require("./MasterInstallmentOption");
var _MasterItems = require("./MasterItems");
var _MasterLeaveType = require("./MasterLeaveType");
var _MasterPostType = require("./MasterPostType");
var _MasterTimeTable = require("./MasterTimeTable");
var _MasterUserType = require("./MasterUserType");
var _StudentAttendance = require("./StudentAttendance");
var _StudentCourse = require("./StudentCourse");
var _StudentCourseFees = require("./StudentCourseFees");
var _StudentInitialCode = require("./StudentInitialCode");
var _StudentLeave = require("./StudentLeave");
var _StudentMarksDetail = require("../controllers/StudentMarksDetail");
var _StudentRegistration = require("./StudentRegistration");
var _StudentTimeTable = require("./StudentTimeTable");
var _UserDetail = require("../controllers/UserDetail");

function initModels(sequelize) {
  var CompanyBankDetails = _CompanyBankDetails(sequelize, DataTypes);
  var CompanyRegistration = _CompanyRegistration(sequelize, DataTypes);
  var EmployeeInitialCode = _EmployeeInitialCode(sequelize, DataTypes);
  var EmployeeRegistration = _EmployeeRegistration(sequelize, DataTypes);
  var FacultyCourse = _FacultyCourse(sequelize, DataTypes);
  var ItemExpenceList = _ItemExpenceList(sequelize, DataTypes);
  var LinkStudentCourse = _LinkStudentCourse(sequelize, DataTypes);
  var MasterAddress = _MasterAddress(sequelize, DataTypes);
  var MasterCourse = _MasterCourse(sequelize, DataTypes);
  var MasterDesignation = _MasterDesignation(sequelize, DataTypes);
  var MasterEmployeeType = _MasterEmployeeType(sequelize, DataTypes);
  var MasterExam = _MasterExam(sequelize, DataTypes);
  var MasterGrade = _MasterGrade(sequelize, DataTypes);
  var MasterHoliday = _MasterHoliday(sequelize, DataTypes);
  var MasterInstallmentOption = _MasterInstallmentOption(sequelize, DataTypes);
  var MasterItems = _MasterItems(sequelize, DataTypes);
  var MasterLeaveType = _MasterLeaveType(sequelize, DataTypes);
  var MasterPostType = _MasterPostType(sequelize, DataTypes);
  var MasterTimeTable = _MasterTimeTable(sequelize, DataTypes);
  var MasterUserType = _MasterUserType(sequelize, DataTypes);
  var StudentAttendance = _StudentAttendance(sequelize, DataTypes);
  var StudentCourse = _StudentCourse(sequelize, DataTypes);
  var StudentCourseFees = _StudentCourseFees(sequelize, DataTypes);
  var StudentInitialCode = _StudentInitialCode(sequelize, DataTypes);
  var StudentLeave = _StudentLeave(sequelize, DataTypes);
  var StudentMarksDetail = _StudentMarksDetail(sequelize, DataTypes);
  var StudentRegistration = _StudentRegistration(sequelize, DataTypes);
  var StudentTimeTable = _StudentTimeTable(sequelize, DataTypes);
  var UserDetail = _UserDetail(sequelize, DataTypes);


  return {
    CompanyBankDetails,
    CompanyRegistration,
    EmployeeInitialCode,
    EmployeeRegistration,
    FacultyCourse,
    ItemExpenceList,
    LinkStudentCourse,
    MasterAddress,
    MasterCourse,
    MasterDesignation,
    MasterEmployeeType,
    MasterExam,
    MasterGrade,
    MasterHoliday,
    MasterInstallmentOption,
    MasterItems,
    MasterLeaveType,
    MasterPostType,
    MasterTimeTable,
    MasterUserType,
    StudentAttendance,
    StudentCourse,
    StudentCourseFees,
    StudentInitialCode,
    StudentLeave,
    StudentMarksDetail,
    StudentRegistration,
    StudentTimeTable,
    UserDetail,
  };
}
module.exports = initModels;
module.exports.initModels = initModels;
module.exports.default = initModels;
