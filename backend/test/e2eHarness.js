/* eslint-disable */
// Starts the REAL backend app (routes, auth, compression, static files)
// with the fake DB injected. Used for E2E performance validation.
//
// Usage: PORT=5050 node test/e2eHarness.js

process.env.JWT_SECRET = process.env.JWT_SECRET || "perf-validation-secret";
process.env.PORT = process.env.PORT || "5050";

const path = require("path");
const fakeDb = require("./fakeDb");

// Inject fake connectDB before the app loads
const dbModulePath = require.resolve("../src/config/db.js");
require.cache[dbModulePath] = {
  id: dbModulePath,
  filename: dbModulePath,
  loaded: true,
  exports: fakeDb,
};

// Event-loop lag monitor (reported every 10s) — detects backend CPU
// saturation under concurrent load.
let lagMax = 0, lagSum = 0, lagN = 0;
let last = process.hrtime.bigint();
setInterval(() => {
  const now = process.hrtime.bigint();
  const drift = Number(now - last) / 1e6 - 100;
  last = now;
  if (drift > lagMax) lagMax = drift;
  lagSum += Math.max(0, drift);
  lagN++;
}, 100).unref();

setInterval(() => {
  const mem = process.memoryUsage();
  console.log(
    `[monitor] rss=${(mem.rss / 1048576).toFixed(0)}MB heap=${(mem.heapUsed / 1048576).toFixed(0)}MB ` +
    `elLagAvg=${(lagSum / Math.max(1, lagN)).toFixed(1)}ms elLagMax=${lagMax.toFixed(1)}ms`
  );
  lagMax = 0; lagSum = 0; lagN = 0;
}, 10000).unref();

require("../src/app.js");
