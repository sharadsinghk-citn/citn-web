/**
 * Biometric attendance tests (node:test). No device, no SQL Server.
 *   npm run test:biometric
 * The sync runs against an in-memory repo that follows the same rules as the SQL
 * (unique punch key, one BIOMETRIC row per student per day).
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const calc = require("../src/services/biometric/attendanceCalc");
const { runSync, isSyncRunning, uniqueDays, recomputeAll, runExclusive } = require("../src/services/biometric/biometricSyncService");

const at = (h, m, day = 2) => new Date(2027, 0, day, h, m, 0); // local time, Jan 2027

function memoryRepo({ mapping = new Map() } = {}) {
  const raw = new Map();
  const attendance = new Map();
  const logs = [];
  let nextId = 0;
  return {
    raw,
    attendance,
    logs,
    startSyncLog: async () => { nextId += 1; logs.push({ id: nextId, status: "RUNNING" }); return nextId; },
    finishSyncLog: async (_pool, id, s) => { Object.assign(logs.find((l) => l.id === id), s); },
    insertRawPunches: async (_pool, dev, punches) => {
      let n = 0;
      for (const p of punches) {
        const k = calc.punchKey(dev, p.deviceUserId, p.recordTime);
        if (!raw.has(k)) { raw.set(k, { deviceUserId: p.deviceUserId, recordTime: p.recordTime }); n += 1; }
      }
      return n;
    },
    loadRawPunches: async (_pool, _dev, from, to) => [...raw.values()].filter((p) => p.recordTime >= from && p.recordTime < to),
    loadMappings: async () => mapping,
    upsertBiometricDay: async (_pool, row) => { attendance.set(`${row.studentId}|${calc.dayKey(row.day)}`, row); },
    punchBounds: async () => {
      const times = [...raw.values()].map((p) => p.recordTime.getTime());
      return times.length ? { first: new Date(Math.min(...times)), last: new Date(Math.max(...times)) } : null;
    },
    replaceBiometricRange: async (_pool, from, to, rows) => {
      for (const [k, v] of [...attendance.entries()]) {
        if (v.day >= from && v.day < to) attendance.delete(k);
      }
      for (const row of rows) attendance.set(`${row.studentId}|${calc.dayKey(row.day)}`, row);
    },
    markDeviceSynced: async () => {},
  };
}

const MAP = new Map([
  ["105", { studentId: 125, registrationNumber: "CITN/2027/00105" }],
  ["106", { studentId: 126, registrationNumber: "CITN/2027/00106" }],
]);

// ---- attendanceCalc -------------------------------------------------------

test("parseClock accepts HH:mm and rejects anything else", () => {
  assert.deepEqual(calc.parseClock("09:30"), { hours: 9, minutes: 30 });
  assert.throws(() => calc.parseClock("9.30"), /Invalid late-after/);
  assert.throws(() => calc.parseClock("25:00"), /Invalid late-after/);
});

test("dedupePunches removes the same user at the same second, keeps different seconds", () => {
  const punches = [
    { deviceUserId: "105", recordTime: at(9, 0) },
    { deviceUserId: "105", recordTime: at(9, 0) },
    { deviceUserId: "105", recordTime: new Date(at(9, 0).getTime() + 1000) },
    { deviceUserId: "106", recordTime: at(9, 0) },
  ];
  const { unique, duplicates } = calc.dedupePunches("dev1", punches);
  assert.equal(unique.length, 3);
  assert.equal(duplicates, 1);
});

test("buildDailyAttendance: first/last punch, working and late minutes", () => {
  const punches = [
    { deviceUserId: "105", recordTime: at(9, 45) },
    { deviceUserId: "105", recordTime: at(13, 0) },
    { deviceUserId: "105", recordTime: at(16, 30) },
  ];
  const { rows, skippedUnmapped } = calc.buildDailyAttendance(punches, MAP, { lateAfter: "09:30" });
  assert.equal(skippedUnmapped, 0);
  assert.equal(rows.length, 1);
  const r = rows[0];
  assert.equal(r.studentId, 125);
  assert.equal(r.registrationNumber, "CITN/2027/00105");
  assert.equal(r.checkIn, "09:45:00");
  assert.equal(r.checkOut, "16:30:00");
  assert.equal(r.workingMinutes, 405); // 09:45 -> 16:30
  assert.equal(r.lateMinutes, 15);
});

test("buildDailyAttendance: single punch is presence with no checkout and no working minutes", () => {
  const { rows } = calc.buildDailyAttendance([{ deviceUserId: "106", recordTime: at(8, 50) }], MAP, { lateAfter: "09:30" });
  assert.equal(rows[0].checkOut, null);
  assert.equal(rows[0].workingMinutes, 0);
  assert.equal(rows[0].lateMinutes, 0); // early arrival is not late
});

test("buildDailyAttendance: unmapped and invalid punches are skipped, never guessed", () => {
  const punches = [
    { deviceUserId: "999", recordTime: at(9, 0) }, // not mapped
    { deviceUserId: "105", recordTime: "not a date" }, // bad time
    { deviceUserId: "105", recordTime: at(9, 0) },
  ];
  const { rows, skippedUnmapped } = calc.buildDailyAttendance(punches, MAP, {});
  assert.equal(skippedUnmapped, 2);
  assert.equal(rows.length, 1);
});

test("buildDailyAttendance: one row per student per day, across days", () => {
  const punches = [
    { deviceUserId: "105", recordTime: at(9, 0, 2) },
    { deviceUserId: "105", recordTime: at(17, 0, 2) },
    { deviceUserId: "105", recordTime: at(9, 0, 3) },
    { deviceUserId: "106", recordTime: at(10, 0, 2) },
  ];
  const { rows } = calc.buildDailyAttendance(punches, MAP, {});
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => `${r.studentId}@${calc.dayKey(r.day)}`), [
    "125@2027-01-02",
    "126@2027-01-02",
    "125@2027-01-03",
  ]);
});

// ---- sync -----------------------------------------------------------------

test("runSync: stores punches, writes one row per student per day, records counts", async () => {
  const repo = memoryRepo({ mapping: MAP });
  const fetchLogs = async () => [
    { deviceUserId: "105", recordTime: at(9, 40, 2) },
    { deviceUserId: "105", recordTime: at(17, 10, 2) },
    { deviceUserId: "105", recordTime: at(17, 10, 2) }, // duplicate inside the fetch
    { deviceUserId: "106", recordTime: at(9, 0, 2) },
  ];
  const res = await runSync({ pool: null, deviceId: 1, repo, fetchLogs, lateAfter: "09:30" });
  assert.equal(res.status, "SUCCESS");
  assert.equal(res.fetched, 4);
  assert.equal(res.inserted, 3);
  assert.equal(res.skipped, 1);
  assert.equal(res.daysWritten, 2);
  assert.equal(repo.attendance.get("125|2027-01-02").checkIn, "09:40:00");
  assert.equal(repo.logs[0].status, "SUCCESS");
  assert.equal(isSyncRunning(), false);
});

test("runSync: running the same fetch again inserts nothing and does not duplicate days", async () => {
  const repo = memoryRepo({ mapping: MAP });
  const fetchLogs = async () => [{ deviceUserId: "105", recordTime: at(9, 0, 2) }, { deviceUserId: "105", recordTime: at(18, 0, 2) }];
  await runSync({ pool: null, deviceId: 1, repo, fetchLogs });
  const second = await runSync({ pool: null, deviceId: 1, repo, fetchLogs });
  assert.equal(second.inserted, 0);
  assert.equal(second.skipped, 2);
  assert.equal(repo.raw.size, 2);
  assert.equal(repo.attendance.size, 1);
});

test("runSync: a later partial fetch for the same day recomputes the whole day from stored punches", async () => {
  const repo = memoryRepo({ mapping: MAP });
  await runSync({ pool: null, deviceId: 1, repo, fetchLogs: async () => [{ deviceUserId: "105", recordTime: at(9, 0, 2) }] });
  await runSync({ pool: null, deviceId: 1, repo, fetchLogs: async () => [{ deviceUserId: "105", recordTime: at(18, 0, 2) }] });
  const row = repo.attendance.get("125|2027-01-02");
  assert.equal(row.checkIn, "09:00:00");
  assert.equal(row.checkOut, "18:00:00");
  assert.equal(row.workingMinutes, 540);
});

test("runSync: unmapped punches make the run PARTIAL, not FAILED", async () => {
  const repo = memoryRepo({ mapping: MAP });
  const res = await runSync({ pool: null, deviceId: 1, repo, fetchLogs: async () => [{ deviceUserId: "777", recordTime: at(9, 0) }] });
  assert.equal(res.status, "PARTIAL");
  assert.equal(res.unmapped, 1);
  assert.equal(res.daysWritten, 0);
});

test("runSync: device failure is recorded as FAILED and releases the lock", async () => {
  const repo = memoryRepo({ mapping: MAP });
  const res = await runSync({ pool: null, deviceId: 1, repo, fetchLogs: async () => { throw new Error("Device timed out"); } });
  assert.equal(res.status, "FAILED");
  assert.match(res.error, /Device timed out/);
  assert.equal(repo.logs[0].status, "FAILED");
  assert.equal(isSyncRunning(), false);
  const next = await runSync({ pool: null, deviceId: 1, repo, fetchLogs: async () => [] });
  assert.equal(next.status, "SUCCESS");
});

test("runSync: a second run while one is in progress is rejected with SYNC_BUSY", async () => {
  const repo = memoryRepo({ mapping: MAP });
  let release;
  const gate = new Promise((r) => { release = r; });
  const first = runSync({ pool: null, deviceId: 1, repo, fetchLogs: async () => { await gate; return []; } });
  await new Promise((r) => setImmediate(r));
  await assert.rejects(runSync({ pool: null, deviceId: 1, repo, fetchLogs: async () => [] }), (e) => e.code === "SYNC_BUSY");
  release();
  assert.equal((await first).status, "SUCCESS");
});

test("uniqueDays returns sorted local midnights without duplicates", () => {
  const days = uniqueDays([at(18, 0, 3), at(9, 0, 2), at(10, 0, 2)]);
  assert.deepEqual(days.map((d) => calc.dayKey(d)), ["2027-01-02", "2027-01-03"]);
});

// ---- recompute, mapping changes, locking, scheduler ------------------------

test("mapping added after punches arrived: recomputeAll counts the old punches", async () => {
  const repo = memoryRepo({ mapping: new Map() }); // nobody mapped yet
  const punches = [{ deviceUserId: "105", recordTime: at(9, 0, 3) }, { deviceUserId: "105", recordTime: at(17, 0, 3) }];
  const first = await runSync({ pool: null, deviceId: 7, repo, fetchLogs: async () => punches, now: at(12, 0, 10) });
  assert.equal(first.status, "PARTIAL");
  assert.equal(repo.attendance.size, 0);

  repo.loadMappings = async () => MAP; // admin maps device user 105 to student 125
  const r = await recomputeAll({ pool: null, deviceId: 7, repo, lateAfter: "09:30" });
  assert.equal(r.daysWritten, 1);
  const row = [...repo.attendance.values()][0];
  assert.equal(row.studentId, 125);
  assert.equal(row.checkIn, "09:00:00");
  assert.equal(row.checkOut, "17:00:00");
});

test("unmapping removes that student's biometric rows on recompute", async () => {
  const mapping = new Map(MAP);
  const repo = memoryRepo({ mapping });
  await runSync({ pool: null, deviceId: 7, repo, fetchLogs: async () => [{ deviceUserId: "105", recordTime: at(9, 0, 3) }], now: at(12, 0, 10) });
  assert.equal(repo.attendance.size, 1);

  mapping.delete("105"); // unmapped
  await recomputeAll({ pool: null, deviceId: 7, repo });
  assert.equal(repo.attendance.size, 0);
});

test("older day that receives new punches is rebuilt, even outside the recent window", async () => {
  const repo = memoryRepo({ mapping: new Map(MAP) });
  const old = [{ deviceUserId: "106", recordTime: at(9, 5, 2) }]; // 2 Jan 2027
  const r = await runSync({ pool: null, deviceId: 7, repo, fetchLogs: async () => old, now: at(12, 0, 20) }); // 18 days later
  assert.equal(r.status, "SUCCESS");
  assert.equal(repo.attendance.size, 1);
});

test("device clock ahead of server clock: punches are still rebuilt", async () => {
  const repo = memoryRepo({ mapping: new Map(MAP) });
  const future = [{ deviceUserId: "105", recordTime: at(9, 0, 15) }];
  await runSync({ pool: null, deviceId: 7, repo, fetchLogs: async () => future, now: at(12, 0, 1) });
  assert.equal(repo.attendance.size, 1);
});

test("runExclusive: rejects with SYNC_BUSY when no wait is allowed, waits when allowed", async () => {
  let release;
  const holder = runExclusive(() => new Promise((r) => { release = r; }));
  await assert.rejects(runExclusive(async () => 1), (e) => e.code === "SYNC_BUSY");

  const waiter = runExclusive(async () => "after", { waitMs: 5000 });
  setTimeout(() => release("done"), 50);
  assert.equal(await holder, "done");
  assert.equal(await waiter, "after");
  assert.equal(isSyncRunning(), false);
});

test("scheduler is off unless BIOMETRIC_SYNC_ENABLED=true", () => {
  const { startBiometricScheduler, configuredInterval } = require("../src/services/biometric/biometricScheduler");
  const before = process.env.BIOMETRIC_SYNC_ENABLED;
  const silent = { log() {}, error() {} };
  try {
    delete process.env.BIOMETRIC_SYNC_ENABLED;
    assert.equal(startBiometricScheduler({ log: silent }), null);
    process.env.BIOMETRIC_SYNC_INTERVAL = "1000";
    assert.equal(configuredInterval(), 30000); // clamped to the minimum
    process.env.BIOMETRIC_SYNC_INTERVAL = "60000";
    assert.equal(configuredInterval(), 60000);
  } finally {
    if (before === undefined) delete process.env.BIOMETRIC_SYNC_ENABLED; else process.env.BIOMETRIC_SYNC_ENABLED = before;
    delete process.env.BIOMETRIC_SYNC_INTERVAL;
  }
});
