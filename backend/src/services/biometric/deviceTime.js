/**
 * Device clock helpers (ZK protocol). Punch times come from the device clock, so a wrong
 * device time means wrong attendance. Device time is local wall-clock time (IST here).
 *
 * Encoding (standard ZK format): seconds counted from 2000-01-01 in a 31-day-month, 12-month grid.
 *   value = (((year%100)*12 + (month-1))*31 + (day-1)) * 86400 + (hour*3600 + minute*60 + second)
 *
 * NOT VERIFIED on the X2008 firmware. Check with GET /device/time before any set.
 */

const CMD_GET_TIME = 201;
const CMD_SET_TIME = 202;
const DEFAULT_TZ = "Asia/Kolkata";

function encodeDeviceTime({ year, month, day, hour, minute, second }) {
  const days = (year % 100) * 12 * 31 + (month - 1) * 31 + (day - 1);
  return days * 86400 + (hour * 60 + minute) * 60 + second;
}

function decodeDeviceTime(value) {
  let t = Math.floor(value);
  const second = t % 60; t = Math.floor(t / 60);
  const minute = t % 60; t = Math.floor(t / 60);
  const hour = t % 24; t = Math.floor(t / 24);
  const day = (t % 31) + 1; t = Math.floor(t / 31);
  const month = (t % 12) + 1; t = Math.floor(t / 12);
  const year = t + 2000;
  return { year, month, day, hour, minute, second };
}

/** Wall-clock fields of a Date in the given time zone (default Asia/Kolkata). */
function wallClockParts(date = new Date(), timeZone = DEFAULT_TZ) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

const pad = (n) => String(n).padStart(2, "0");
function formatDeviceTime(f) {
  return `${f.year}-${pad(f.month)}-${pad(f.day)} ${pad(f.hour)}:${pad(f.minute)}:${pad(f.second)}`;
}

/** Device minus server, in seconds (positive = device is ahead). Both are wall-clock fields. */
function driftSeconds(deviceFields, serverFields) {
  const asUtc = (f) => Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute, f.second) / 1000;
  return Math.round(asUtc(deviceFields) - asUtc(serverFields));
}

module.exports = {
  CMD_GET_TIME,
  CMD_SET_TIME,
  DEFAULT_TZ,
  encodeDeviceTime,
  decodeDeviceTime,
  wallClockParts,
  formatDeviceTime,
  driftSeconds,
};
