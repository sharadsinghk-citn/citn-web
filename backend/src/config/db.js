const mssql = require("mssql");
const dotenv = require("dotenv");
dotenv.config();

const config = {
  server: process.env.DB_SERVER,
  database: process.env.DB_DATABASE,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  options: {
    encrypt: false,
    enableArithAbort: true,
    trustServerCertificate: true,
  },
  requestTimeout: 60000,
  port: 1433,
};

const connectDB = async () => {
  try {
    const pool = await mssql.connect(config);
    console.log("Database connected");
    return pool;
  } catch (err) {
    console.error("DB Connection Error:", err);
    process.exit(1);
  }
};

module.exports = { connectDB, config };
