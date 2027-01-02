/**
 * node --test test/zklibGuard.test.js
 * Device-drop crash containment. Uses a fake process emitter, so the test runner is not affected.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { installZklibGuard, isZklibError } = require("../src/services/biometric/zklibGuard");

function zkError() {
  const e = new TypeError("Cannot read properties of null (reading 'subarray')");
  e.stack = "TypeError: Cannot read properties of null\n    at /app/node_modules/node-zklib/zklibtcp.js:234:44";
  return e;
}

test("predicate matches only node-zklib stacks", () => {
  assert.equal(isZklibError(zkError()), true);
  assert.equal(isZklibError(new Error("db down")), false);
  assert.equal(isZklibError(null), false);
  assert.equal(isZklibError("string reason"), false);
});

test("node-zklib rejection is contained", () => {
  const fake = new EventEmitter();
  installZklibGuard(fake);
  assert.doesNotThrow(() => fake.emit("unhandledRejection", zkError(), Promise.resolve()));
});

test("other rejections still propagate (crash as before)", () => {
  const fake = new EventEmitter();
  installZklibGuard(fake);
  assert.throws(() => fake.emit("unhandledRejection", new Error("unrelated"), Promise.resolve()), /unrelated/);
});
