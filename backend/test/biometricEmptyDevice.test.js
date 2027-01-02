/**
 * node --test test/biometricEmptyDevice.test.js
 * Empty device (count 0): bulk read must be skipped. No device, no network.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { readIfNonEmpty } = require("../src/services/biometricService");

function fakeZk(info, readImpl) {
  let reads = 0;
  return {
    reads: () => reads,
    getInfo: async () => {
      if (info instanceof Error) throw info;
      return info;
    },
    read: async () => { reads++; return readImpl(); },
  };
}

test("count 0 skips the bulk read and returns []", async () => {
  const zk = fakeZk({ userCounts: 0 }, () => { throw new Error("must not read"); });
  const rows = await readIfNonEmpty(zk, "userCounts", () => zk.read());
  assert.deepEqual(rows, []);
  assert.equal(zk.reads(), 0);
});

test("count > 0 performs the normal read", async () => {
  const zk = fakeZk({ logCounts: 3 }, () => [{ a: 1 }]);
  const rows = await readIfNonEmpty(zk, "logCounts", () => zk.read());
  assert.equal(rows.length, 1);
  assert.equal(zk.reads(), 1);
});

test("unknown count or getInfo failure falls back to the normal read", async () => {
  const zkA = fakeZk({}, () => [{ a: 1 }]);
  assert.equal((await readIfNonEmpty(zkA, "userCounts", () => zkA.read())).length, 1);
  const zkB = fakeZk(new Error("no info"), () => [{ b: 1 }]);
  assert.equal((await readIfNonEmpty(zkB, "userCounts", () => zkB.read())).length, 1);
});
