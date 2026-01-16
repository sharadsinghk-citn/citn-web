const Sequelize = require('sequelize');
module.exports = function(sequelize, DataTypes) {
  return sequelize.define('LinkStudentCourse', {
    StudentCourseId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    StudentId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    CourseId: {
      type: DataTypes.INTEGER,
      allowNull: true
    }
  }, {
    sequelize,
    tableName: 'LinkStudentCourse',
    schema: 'dbo',
    timestamps: false
  });
};
