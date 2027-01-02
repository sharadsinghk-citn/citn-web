/** node --test test/deviceTime.test.js  (pure clock math, no device) */
const test = require("node:test");
const assert = require("node:assert/strict");
const t = require("../src/services/biometric/deviceTime");

test("2027-01-01 00:00:00 encodes to 27*372 days, and decodes back", () => {
  const f = { year: 2027, month: 1, day: 1, hour: 0, minute: 0, second: 0 };
  assert.equal(t.encodeDeviceTime(f), 27 * 372 * 86400);
  assert.deepEqual(t.decodeDeviceTime(t.encodeDeviceTime(f)), f);
});

test("round trip for arbitrary times", () => {
  const samples = [
    { year: 2027, month: 12, day: 31, hour: 23, minute: 59, second: 59 },
    { year: 2030, month: 2, day: 28, hour: 9, minute: 30, second: 5 },
    { year: 2026, month: 6, day: 15, hour: 12, minute: 0, second: 0 },
  ];
  for (const f of samples) assert.deepEqual(t.decodeDeviceTime(t.encodeDeviceTime(f)), f);
});

test("IST wall clock: 2027-01-01T00:00:00Z is 05:30:00 on the same day", () => {
  const p = t.wallClockParts(new Date("2027-01-01T00:00:00Z"), "Asia/Kolkata");
  assert.deepEqual(p, { year: 2027, month: 1, day: 1, hour: 5, minute: 30, second: 0 });
  assert.equal(t.formatDeviceTime(p), "2027-01-01 05:30:00");
});

test("drift: device ahead is positive, behind is negative", () => {
  const server = { year: 2027, month: 1, day: 1, hour: 10, minute: 0, second: 0 };
  assert.equal(t.driftSeconds({ ...server, minute: 2 }, server), 120);
  assert.equal(t.driftSeconds({ ...server, hour: 9, minute: 59, second: 30 }, server), -30);
});
