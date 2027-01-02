/**
 * Pure biometric attendance calculations. No I/O: safe to unit test.
 *
 * Device punches are timestamps with a device user id. Only punches whose
 * device user id is MAPPED to a CITN student count. Nothing is mapped by name.
 *
 * Timezone: a punch's calendar day and clock time come from the Date as the
 * backend process sees it. Run the backend on a machine whose timezone matches
 * the device clock (India, IST). Confirm with biometricProbe before go-live.
 */

const DEFAULT_LATE_AFTER = "09:30"; // school/institute start; override with BIOMETRIC_LATE_AFTER

const pad = (n) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" in the Date's local calendar. */
function dayKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "HH:mm:ss" local clock time. */
function clockTime(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Local midnight of the Date's day (what StudentAttendance.AttendanceDate stores). */
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

/** Parse "HH:mm" into { hours, minutes }. Throws on bad input. */
function parseClock(value) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || "").trim());
  if (!m) throw new Error(`Invalid late-after time "${value}". Use HH:mm, for example 09:30.`);
  return { hours: Number(m[1]), minutes: Number(m[2]) };
}

/** Identity of one device punch. Same user + same device + same second = same punch. */
function punchKey(deviceId, deviceUserId, recordTime) {
  const t = recordTime instanceof Date ? recordTime : new Date(recordTime);
  const sec = Math.floor(t.getTime() / 1000);
  return `${deviceId}|${String(deviceUserId).trim()}|${sec}`;
}

/** Drop duplicate punches inside one fetch (same device, user and second). */
function dedupePunches(deviceId, punches) {
  const seen = new Set();
  const unique = [];
  for (const p of punches) {
    const key = punchKey(deviceId, p.deviceUserId, p.recordTime);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
  }
  return { unique, duplicates: punches.length - unique.length };
}

/**
 * Build one attendance row per (student, day) from raw punches.
 *
 * @param {Array<{deviceUserId: string, recordTime: Date}>} punches
 * @param {Map<string, {studentId: number, registrationNumber: string|null}>} mapByDeviceUserId
 * @param {{lateAfter?: string}} [opts]
 * @returns {{rows: Array, skippedUnmapped: number}}
 */
function buildDailyAttendance(punches, mapByDeviceUserId, opts = {}) {
  const late = parseClock(opts.lateAfter || DEFAULT_LATE_AFTER);
  const groups = new Map();
  let skippedUnmapped = 0;

  for (const p of punches) {
    const mapping = mapByDeviceUserId.get(String(p.deviceUserId).trim());
    if (!mapping || !mapping.studentId) {
      skippedUnmapped += 1;
      continue;
    }
    const t = p.recordTime instanceof Date ? p.recordTime : new Date(p.recordTime);
    if (Number.isNaN(t.getTime())) {
      skippedUnmapped += 1;
      continue;
    }
    const key = `${mapping.studentId}|${dayKey(t)}`;
    if (!groups.has(key)) {
      groups.set(key, { studentId: mapping.studentId, registrationNumber: mapping.registrationNumber || null, day: startOfDay(t), times: [] });
    }
    groups.get(key).times.push(t);
  }

  const rows = [];
  for (const g of groups.values()) {
    g.times.sort((a, b) => a - b);
    const first = g.times[0];
    const last = g.times[g.times.length - 1];
    const lateAt = new Date(g.day.getFullYear(), g.day.getMonth(), g.day.getDate(), late.hours, late.minutes, 0, 0);
    rows.push({
      studentId: g.studentId,
      registrationNumber: g.registrationNumber,
      day: g.day,
      firstPunchIn: first,
      lastPunchOut: g.times.length >= 2 ? last : null,
      punchCount: g.times.length,
      checkIn: clockTime(first),
      checkOut: g.times.length >= 2 ? clockTime(last) : null,
      workingMinutes: g.times.length >= 2 ? Math.round((last - first) / 60000) : 0,
      lateMinutes: Math.max(0, Math.round((first - lateAt) / 60000)),
    });
  }
  rows.sort((a, b) => a.day - b.day || a.studentId - b.studentId);
  return { rows, skippedUnmapped };
}

module.exports = {
  DEFAULT_LATE_AFTER,
  dayKey,
  clockTime,
  startOfDay,
  parseClock,
  punchKey,
  dedupePunches,
  buildDailyAttendance,
};
