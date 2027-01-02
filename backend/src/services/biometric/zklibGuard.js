/**
 * Contains a known crash in node-zklib@1.3.0.
 *
 * When the device drops a TCP request, readWithBuffer() rejects its promise but
 * keeps running, then reads `reply.subarray` on null. That TypeError becomes an
 * unhandled promise rejection, and Node 15+ exits the whole backend process.
 * The caller's withDevice() already gets the real rejection and retries, so only the
 * stray rejection needs to be contained.
 *
 * Only rejections whose stack comes from node-zklib are swallowed. Everything else
 * is rethrown, so it still crashes the process as before.
 */

function isZklibError(reason) {
  return Boolean(reason) && typeof reason.stack === "string" && /node-zklib[\\/]/.test(reason.stack);
}

const installedOn = new WeakSet();

function installZklibGuard(proc = process) {
  if (installedOn.has(proc)) return;
  installedOn.add(proc);
  proc.on("unhandledRejection", (reason) => {
    if (isZklibError(reason)) {
      console.error("[biometric] device connection dropped; contained library error:", reason.message);
      return;
    }
    throw reason; // preserve default behaviour for every other rejection
  });
}

module.exports = { installZklibGuard, isZklibError };
