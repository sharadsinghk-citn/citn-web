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
  // 🔧 Connection pooling — one shared pool for the whole process.
  // Important on a single self-hosted machine: caps concurrent
  // connections instead of letting them grow unbounded.
  pool: {
    max: 10,
    min: 0,
    idleTimeoutMillis: 30000,
  },
};

// Single shared pool promise. Every caller of connectDB() reuses the
// SAME pool — no reconnect, no per-request logging.
let poolPromise = null;

const connectDB = () => {
  if (!poolPromise) {
    poolPromise = new mssql.ConnectionPool(config)
      .connect()
      .then((pool) => {
        console.log("✅ Database pool created");
        pool.on("error", (err) => {
          console.error("DB Pool Error:", err.message);
        });
        return pool;
      })
      .catch((err) => {
        // Reset so the next request can retry instead of caching a
        // permanently rejected promise.
        poolPromise = null;
        throw err;
      });
  }
  return poolPromise;
};

module.exports = { connectDB, config };
