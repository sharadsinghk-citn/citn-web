/**
 * node --test test/deviceJobs.test.js
 * Worker rules with a fake repo and fake device. No DB, no network.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

process.env.BIOMETRIC_PUSH_ENABLED = "true";
const { processDeviceJobs } = require("../src/services/biometric/deviceJobService");

function fakeRepo(jobs, { collision = false } = {}) {
  const log = { marks: [], mappings: [], collisionChecks: [] };
  return {
    log,
    findDeviceIdCollision: async (_p, args) => { log.collisionChecks.push(args); return collision; },
    loadPendingDeviceJobs: async () => jobs.filter((j) => j.Status !== "DONE" && j.Attempts < 5).map((j) => ({ ...j })),
    markDeviceJob: async (_p, id, v) => {
      log.marks.push({ id, ...v });
      const j = jobs.find((x) => x.Id === id);
      Object.assign(j, { Status: v.status, Attempts: v.attempts });
    },
    ensureDeviceMapping: async (_p, m) => { log.mappings.push(m); },
  };
}

function fakeDevice({ online = true, failWith = null } = {}) {
  const writes = [];
  return {
    writes,
    checkConnection: async () => (online ? { ok: true } : { ok: false, code: "CONNECT" }),
    setDeviceUser: async (u) => {
      if (failWith) throw new Error(failWith);
      writes.push(u);
      return { ok: true };
    },
  };
}

const job = (Id, StudentId, Attempts = 0) => ({
  Id, StudentId, Attempts, Status: "PENDING", StudentFirstName: "Riya", StudentLastName: "Sharma", RegistrationNumber: "CITN/026/2344",
});

test("write disabled: nothing is written and attempts do not change", async () => {
  process.env.BIOMETRIC_DEVICE_WRITE_ENABLED = "false";
  const jobs = [job(1, 101)];
  const repo = fakeRepo(jobs);
  const dev = fakeDevice();
  const r = await processDeviceJobs({ pool: {}, deviceId: 1, deps: { repo, bio: dev } });
  assert.equal(r.skipped, "WRITE_DISABLED");
  assert.equal(dev.writes.length, 0);
  assert.equal(repo.log.marks.length, 0);
});

test("device offline: job stays PENDING with no attempt counted", async () => {
  process.env.BIOMETRIC_DEVICE_WRITE_ENABLED = "true";
  const jobs = [job(1, 101)];
  const repo = fakeRepo(jobs);
  const r = await processDeviceJobs({ pool: {}, deviceId: 1, deps: { repo, bio: fakeDevice({ online: false }) } });
  assert.equal(r.skipped, "DEVICE_OFFLINE");
  assert.equal(repo.log.marks.length, 0);
  assert.equal(jobs[0].Status, "PENDING");
});

test("success: user written with uid = studentId, mapping created, job DONE", async () => {
  process.env.BIOMETRIC_DEVICE_WRITE_ENABLED = "true";
  const jobs = [job(1, 101), job(2, 102)];
  const repo = fakeRepo(jobs);
  const dev = fakeDevice();
  const r = await processDeviceJobs({ pool: {}, deviceId: 7, deps: { repo, bio: dev } });
  assert.equal(r.written, 2);
  assert.deepEqual(dev.writes.map((w) => w.uid), [101, 102]);
  assert.equal(dev.writes[0].userId, "2344");
  assert.equal(dev.writes[0].name, "Riya Sharma");
  assert.deepEqual(repo.log.mappings[0], { deviceId: 7, studentId: 101, deviceUserId: "2344", registrationNumber: "CITN/026/2344" });
  assert.equal(jobs.every((j) => j.Status === "DONE"), true);
});

test("failure: attempt counted, batch stops, remaining jobs untouched", async () => {
  process.env.BIOMETRIC_DEVICE_WRITE_ENABLED = "true";
  process.env.BIOMETRIC_DEVICE_JOB_MAX_ATTEMPTS = "5";
  const jobs = [job(1, 101), job(2, 102)];
  const repo = fakeRepo(jobs);
  const r = await processDeviceJobs({ pool: {}, deviceId: 1, deps: { repo, bio: fakeDevice({ failWith: "device refused" }) } });
  assert.equal(r.retrying, 1);
  assert.equal(repo.log.marks.length, 1);
  assert.equal(repo.log.marks[0].attempts, 1);
  assert.equal(repo.log.marks[0].status, "PENDING");
  assert.equal(jobs[1].Status, "PENDING");
});

test("reaching max attempts marks the job FAILED", async () => {
  process.env.BIOMETRIC_DEVICE_WRITE_ENABLED = "true";
  process.env.BIOMETRIC_DEVICE_JOB_MAX_ATTEMPTS = "2";
  const jobs = [job(1, 101, 1)];
  const repo = fakeRepo(jobs);
  const r = await processDeviceJobs({ pool: {}, deviceId: 1, deps: { repo, bio: fakeDevice({ failWith: "timeout" }) } });
  assert.equal(r.failed, 1);
  assert.equal(repo.log.marks[0].status, "FAILED");
  process.env.BIOMETRIC_DEVICE_JOB_MAX_ATTEMPTS = "5";
});

test("StudentId above 65535 is FAILED without a device write", async () => {
  process.env.BIOMETRIC_DEVICE_WRITE_ENABLED = "true";
  const jobs = [job(1, 70000)];
  const repo = fakeRepo(jobs);
  const dev = fakeDevice();
  const r = await processDeviceJobs({ pool: {}, deviceId: 1, deps: { repo, bio: dev } });
  assert.equal(r.failed, 1);
  assert.equal(dev.writes.length, 0);
  assert.equal(repo.log.marks[0].error, "ID_OUT_OF_RANGE");
});

test("device ID collision: nothing written, job FAILED with DEVICE_ID_COLLISION", async () => {
  process.env.BIOMETRIC_DEVICE_WRITE_ENABLED = "true";
  const jobs = [job(1, 101)];
  const repo = fakeRepo(jobs, { collision: true });
  const dev = fakeDevice();
  const r = await processDeviceJobs({ pool: {}, deviceId: 1, deps: { repo, bio: dev } });
  assert.equal(r.failed, 1);
  assert.equal(dev.writes.length, 0);
  assert.equal(repo.log.marks[0].error, "DEVICE_ID_COLLISION");
});

test("registration without 4 digits: FAILED BAD_REGISTRATION_NUMBER, no write", async () => {
  process.env.BIOMETRIC_DEVICE_WRITE_ENABLED = "true";
  const jobs = [{ ...job(1, 101), RegistrationNumber: "CITN/2" }];
  const repo = fakeRepo(jobs);
  const dev = fakeDevice();
  const r = await processDeviceJobs({ pool: {}, deviceId: 1, deps: { repo, bio: dev } });
  assert.equal(r.failed, 1);
  assert.equal(dev.writes.length, 0);
  assert.equal(repo.log.marks[0].error, "BAD_REGISTRATION_NUMBER");
});
