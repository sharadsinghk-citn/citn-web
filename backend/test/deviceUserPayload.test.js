/** node --test test/deviceUserPayload.test.js  (pure layout checks, no device) */
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildUser72, asciiField, deviceIdFromRegistration, deviceIdFullFromRegistration } = require("../src/services/biometric/deviceUserPayload");

test("72-byte record layout", () => {
  const b = buildUser72({ uid: 1234, userId: "1234", name: "Riya Sharma" });
  assert.equal(b.length, 72);
  assert.equal(b.readUInt16LE(0), 1234);
  assert.equal(b.readUInt8(2), 0);
  assert.deepEqual([...b.subarray(3, 11)], [0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(b.subarray(11, 35).toString("ascii").replace(/\0+$/, ""), "Riya Sharma");
  assert.equal(b.readUInt32LE(35), 0);
  assert.equal(b.readUInt8(39), 1);
  assert.equal(b.subarray(48, 72).toString("ascii").replace(/\0+$/, ""), "1234");
});

test("non-ASCII name is stripped, never transliterated; long name truncated to 24", () => {
  assert.equal(asciiField("Amit ठाकुर", 24).toString("ascii").replace(/\0+$/, ""), "Amit");
  const long = "A".repeat(40);
  assert.equal(asciiField(long, 24).toString("ascii"), "A".repeat(24));
});

test("invalid uid or userId is rejected", () => {
  assert.throws(() => buildUser72({ uid: 0, userId: "1", name: "x" }), RangeError);
  assert.throws(() => buildUser72({ uid: 65536, userId: "1", name: "x" }), RangeError);
  assert.throws(() => buildUser72({ uid: 5, userId: "ABC", name: "x" }), RangeError);
  assert.throws(() => buildUser72({ uid: 5, userId: "1234567890", name: "x" }), RangeError);
});

test("device ID = last 4 digits of the registration number", () => {
  assert.equal(deviceIdFromRegistration("CITN/026/2344"), "2344");
  assert.equal(deviceIdFromRegistration("CITN/026/0042"), "0042");
  assert.equal(deviceIdFromRegistration("CITN/2"), null);
  assert.equal(deviceIdFromRegistration(null), null);
});

test("fallback ID = all digits of the registration number", () => {
  assert.equal(deviceIdFullFromRegistration("CITN/026/2344"), "0262344");
  assert.equal(deviceIdFullFromRegistration(""), null);
  assert.equal(deviceIdFullFromRegistration("1234567890"), null);
});
