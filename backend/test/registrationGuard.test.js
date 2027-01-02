/**
 * Registration auto-send guard. Run: node --test test/registrationGuard.test.js
 * Registration confirmations must not be claimed or queued unless REGISTRATION_AUTO_SEND=true.
 * No DB, no device, no network.
 */
const test = require("node:test");
const assert = require("node:assert/strict");

const ENV_KEY = "REGISTRATION_AUTO_SEND";

function fakePool(captured) {
  const request = () => {
    const req = {
      input() { return req; },
      query(sql) { captured.push(sql); return Promise.resolve({ recordset: [], rowsAffected: [0] }); },
    };
    return req;
  };
  return { request };
}

function withEnv(value, fn) {
  const before = process.env[ENV_KEY];
  if (value === undefined) delete process.env[ENV_KEY]; else process.env[ENV_KEY] = value;
  return Promise.resolve().then(fn).finally(() => {
    if (before === undefined) delete process.env[ENV_KEY]; else process.env[ENV_KEY] = before;
  });
}

test("worker: registration jobs are excluded from claims when the switch is off (default)", async () => {
  await withEnv(undefined, async () => {
    const { NotificationWorker } = require("../src/worker/notificationWorker");
    const w = new NotificationWorker({ enforcePacing: false, enforceOperationalWindow: false });
    const sqls = [];
    await w.claimJobsForChannel(fakePool(sqls), "WHATSAPP", 5);
    assert.ok(sqls.length >= 1);
    assert.ok(sqls.every((q) => q.includes("q.PurposeCategory <> 'REGISTRATION'")), "guard missing from claim SQL");
  });
});

test("worker: registration jobs are allowed only when REGISTRATION_AUTO_SEND=true", async () => {
  await withEnv("true", async () => {
    const { NotificationWorker } = require("../src/worker/notificationWorker");
    const w = new NotificationWorker({ enforcePacing: false, enforceOperationalWindow: false });
    const sqls = [];
    await w.claimJobsForChannel(fakePool(sqls), "WHATSAPP", 5);
    assert.ok(sqls.every((q) => !q.includes("PurposeCategory <> 'REGISTRATION'")));
  });
});

test("engine: no registration job is written while REGISTRATION_AUTO_SEND is off", async () => {
  await withEnv(undefined, async () => {
    const { enqueueRegistrationNotificationsInTransaction } = require("../src/services/communication/notificationEngine");
    // Any DB access would throw: the function must return before touching the transaction.
    const tx = new Proxy({}, { get() { throw new Error("DB touched while switch is off"); } });
    const r = await enqueueRegistrationNotificationsInTransaction(tx, {
      studentId: 1, registrationNumber: "REG1", studentFirstName: "A", studentLastName: "B",
      contactNo: "9999999999", createdBy: 1,
    });
    assert.equal(r.queuedCount, 0);
    assert.deepEqual(r.jobs, []);
    assert.equal(r.skipped, "REGISTRATION_AUTO_SEND_OFF");
  });
});
