require("dotenv").config({
  path: require("path").join(__dirname, "../../.env"),
});
const PizZip = require("pizzip");
const Docxtemplater = require("docxtemplater");
const fs = require("fs");
const path = require("path");
const moment = require("moment");
const sql = require("mssql");


// DB Connection (same as your project)
const config = {
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  options: {
    trustServerCertificate: true,
  },
};

// Grade validation
const ALLOWED_GRADES = ["S", "A", "B", "C", "D", "E", "F"];

// MAIN FUNCTION
async function generateCertificate(studentId, grade = "A", type = "basic") {
  try {
    if (!ALLOWED_GRADES.includes(grade)) {
      console.log("Invalid Grade. Allowed grades:", ALLOWED_GRADES);
      return;
    }

    let pool = await sql.connect(config);

    // Fetch student details
    const result = await pool
      .request()
      .input("studentId", studentId)
      .query(`
        SELECT 
          s.StudentFirstName + ' ' + ISNULL(s.StudentLastName,'') as name,
          s.FathersName,
          s.RegistrationNumber,
          scm.CreatedOn as DateOfJoining,
          mc.CourseName,
          mc.CourseDuration
        FROM StudentRegistration s
        JOIN StudentCourse scm ON scm.StudentId = s.StudentId
        JOIN MasterCourse mc ON mc.CourseId = scm.CourseId
        WHERE s.StudentId = @studentId
      `);

    if (result.recordset.length === 0) {
      console.log("Student not found");
      return;
    }

    const data = result.recordset[0];

    // Load template
    const templatePath = path.join(
      __dirname,
      "../certificates/templates/certificate_template.docx"
    );

    const content = fs.readFileSync(templatePath, "binary");

    const zip = new PizZip(content);

    const doc = new Docxtemplater(zip, {
      paragraphLoop: true,
      linebreaks: true,
    });

    // Replace placeholders
    doc.setData({
  NAME: data.name?.toUpperCase(),
  FATHERS_NAME: data.FathersName?.toUpperCase(),
  SELECTED_COURSE: data.CourseName?.toUpperCase(),
  GRADE: grade?.toUpperCase(),
  REG_NUM: data.RegistrationNumber?.toUpperCase(),
  COURSE_DUR: data.CourseDuration?.toUpperCase(),
  DATE_OF_JOINING: moment(data.DateOfJoining).format("DD-MM-YYYY"),
  CURRENT_DATE: moment().format("DD-MM-YYYY"),
  CERTIFICATE_TYPE: type?.toUpperCase(),
    });

    doc.render();

    const buf = doc.getZip().generate({
      type: "nodebuffer",
      compression: "DEFLATE",
    });

    const outputDir = path.join(__dirname, "../certificates/generated");

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const fileName = `certificate_${studentId}_${type}_${Date.now()}.docx`;

    const outputPath = path.join(outputDir, fileName);

    fs.writeFileSync(outputPath, buf);

    console.log("Certificate Generated Successfully:", outputPath);
  } catch (error) {
    console.error("Certificate Generation Error:", error);
  }
}

// MANUAL RUN TEST
generateCertificate(1575, "S", "basic");
