/**
 * ZK protocol payload for creating/updating a device user (CMD_USER_WRQ = 8).
 *
 * Layout: 72-byte user record (the format used by most ZKTeco/eSSL firmware).
 *   0-1   uid (uint16 LE)     internal slot, 1..65535
 *   2     role (0 = normal)
 *   3-10  password            zeros (no device password)
 *   11-34 name                ASCII, max 24 bytes, null padded
 *   35-38 card number         0
 *   39    1 (fixed byte per reference implementations)
 *   40-46 group               zeros
 *   47    reserved
 *   48-71 userId (text)       the ID punches are reported with, max 24 bytes
 *
 * NOT VERIFIED on the X2008 firmware. A write must be read back on the device before it is enabled.
 */

const CMD_USER_WRQ = 8;
const CMD_REFRESHDATA = 1013;
const CMD_ACK_OK = 2000;
const CMD_ACK_ERROR = 2001;
const USER_RECORD_SIZE = 72;
const MAX_UID = 65535;

/** Device firmware only accepts printable ASCII. Non-ASCII (Hindi etc.) is removed, never transliterated. */
function asciiField(value, len) {
  const clean = String(value ?? "").replace(/[^\x20-\x7E]/g, "").trim().slice(0, len);
  const buf = Buffer.alloc(len);
  buf.write(clean, "ascii");
  return buf;
}

function buildUser72({ uid, userId, name, role = 0 }) {
  if (!Number.isInteger(uid) || uid < 1 || uid > MAX_UID) {
    throw new RangeError(`uid must be an integer 1..${MAX_UID}`);
  }
  const id = String(userId ?? "");
  if (!/^\d{1,9}$/.test(id)) throw new RangeError("userId must be 1-9 digits");

  const b = Buffer.alloc(USER_RECORD_SIZE);
  b.writeUInt16LE(uid, 0);
  b.writeUInt8(role, 2);
  asciiField(name, 24).copy(b, 11);
  b.writeUInt32LE(0, 35);
  b.writeUInt8(1, 39);
  asciiField(id, 24).copy(b, 48);
  return b;
}

/**
 * Device user ID from a registration number: the last 4 digits.
 * "CITN/026/2344" -> "2344". Returns null when there are fewer than 4 digits.
 */
function deviceIdFromRegistration(registrationNumber) {
  const digits = String(registrationNumber ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : null;
}

/**
 * Fallback device user ID: all digits of the registration number, used only when the
 * last 4 digits clash. "CITN/026/2344" -> "0262344". Null if empty or longer than 9 digits.
 */
function deviceIdFullFromRegistration(registrationNumber) {
  const digits = String(registrationNumber ?? "").replace(/\D/g, "");
  return digits.length >= 1 && digits.length <= 9 ? digits : null;
}

module.exports = {
  deviceIdFromRegistration,
  deviceIdFullFromRegistration,
  buildUser72,
  asciiField,
  CMD_USER_WRQ,
  CMD_REFRESHDATA,
  CMD_ACK_OK,
  CMD_ACK_ERROR,
  USER_RECORD_SIZE,
  MAX_UID,
};
