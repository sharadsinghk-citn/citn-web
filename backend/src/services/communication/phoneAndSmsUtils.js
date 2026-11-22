/**
 * Phone number normalization, GSM-7 / Unicode SMS segment estimator,
 * and message template placeholder engine.
 */

const { SUPPORTED_PLACEHOLDERS } = require("./constants");

// Standard GSM 03.38 7-bit basic character set + extension table (2 septets each)
const GSM7_BASIC = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà".split(
    ""
  )
);
const GSM7_EXTENDED = new Set("^{}\\[~]|€\f".split(""));

/**
 * Normalizes Indian & E.164 mobile numbers.
 * Valid Indian mobile: 10 digits starting with 6-9, prefixed with +91 -> "+91XXXXXXXXXX".
 * Also accepts valid international E.164 (+[1-9][0-9]{7,14}).
 */
function normalizePhoneNumber(rawPhone, defaultCountryCode = "+91") {
  if (rawPhone === null || rawPhone === undefined) {
    return { valid: false, normalized: null, reason: "Missing phone number" };
  }

  let cleaned = String(rawPhone).trim();
  if (!cleaned) {
    return { valid: false, normalized: null, reason: "Empty phone number" };
  }

  // Strip spaces, dashes, parentheses, dots
  cleaned = cleaned.replace(/[\s\-().]/g, "");

  // Handle 00 prefix -> +
  if (cleaned.startsWith("00")) {
    cleaned = "+" + cleaned.slice(2);
  }

  // Strip leading 0 for 11-digit domestic Indian format (e.g. 09876543210)
  if (/^0[6-9]\d{9}$/.test(cleaned)) {
    cleaned = cleaned.slice(1);
  }

  // Handle 91XXXXXXXXXX without plus
  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    cleaned = "+" + cleaned;
  }

  // Plain 10-digit Indian mobile
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    const prefix = defaultCountryCode.startsWith("+")
      ? defaultCountryCode
      : `+${defaultCountryCode}`;
    return { valid: true, normalized: `${prefix}${cleaned}`, reason: null };
  }

  // Validate +91 specifically (must start 6-9 and be 10 digits after +91)
  if (cleaned.startsWith("+91")) {
    const national = cleaned.slice(3);
    if (!/^[6-9]\d{9}$/.test(national)) {
      return {
        valid: false,
        normalized: null,
        reason: "Invalid Indian mobile number format",
      };
    }
    return { valid: true, normalized: cleaned, reason: null };
  }

  // Generic international E.164 (+ followed by 8..15 digits)
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return { valid: true, normalized: cleaned, reason: null };
  }

  return {
    valid: false,
    normalized: null,
    reason: "Invalid mobile number",
  };
}

/**
 * Calculates accurate SMS encoding (GSM-7 vs UCS-2 Unicode), character length,
 * septet/code-unit count, and multi-part SMS segment count (Part 9 & Part 21 #29).
 */
function calculateSmsSegments(text) {
  const str = String(text || "");
  if (str.length === 0) {
    return {
      encoding: "GSM-7",
      charCount: 0,
      unitCount: 0,
      segments: 0,
      perSegmentLimit: 160,
      remainingInSegment: 160,
    };
  }

  let isGsm7 = true;
  let septets = 0;

  // Iterate over Unicode code points
  for (const ch of str) {
    if (GSM7_BASIC.has(ch)) {
      septets += 1;
    } else if (GSM7_EXTENDED.has(ch)) {
      septets += 2; // escape + extended char
    } else {
      isGsm7 = false;
      break;
    }
  }

  if (isGsm7) {
    const singleLimit = 160;
    const multiLimit = 153;
    const segments = septets <= singleLimit ? 1 : Math.ceil(septets / multiLimit);
    const perSegmentLimit = segments === 1 ? singleLimit : multiLimit;
    const capacity = segments * perSegmentLimit;
    return {
      encoding: "GSM-7",
      charCount: str.length,
      unitCount: septets,
      segments,
      perSegmentLimit,
      remainingInSegment: capacity - septets,
    };
  }

  // UCS-2 / UTF-16 code units (surrogate pairs count as 2 code units in SMS UCS-2)
  const codeUnits = str.length;
  const singleLimit = 70;
  const multiLimit = 67;
  const segments = codeUnits <= singleLimit ? 1 : Math.ceil(codeUnits / multiLimit);
  const perSegmentLimit = segments === 1 ? singleLimit : multiLimit;
  const capacity = segments * perSegmentLimit;

  return {
    encoding: "UNICODE",
    charCount: Array.from(str).length,
    unitCount: codeUnits,
    segments,
    perSegmentLimit,
    remainingInSegment: capacity - codeUnits,
  };
}

/**
 * Extracts all {{variableName}} placeholders referenced in a message template.
 */
function extractPlaceholders(templateText) {
  const str = String(templateText || "");
  const matches = str.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g);
  const found = new Set();
  for (const m of matches) {
    found.add(m[1]);
  }
  return Array.from(found);
}

/**
 * Renders a message template with provided variables and validates that no
 * unresolved or missing required placeholders remain before dispatch (Part 14).
 */
function renderMessageTemplate(templateText, variables = {}) {
  const placeholders = extractPlaceholders(templateText);
  const missingPlaceholders = [];
  const unsupportedPlaceholders = [];

  for (const key of placeholders) {
    if (!SUPPORTED_PLACEHOLDERS.includes(key)) {
      unsupportedPlaceholders.push(key);
    }
    const val = variables[key];
    if (val === undefined || val === null || String(val).trim() === "") {
      missingPlaceholders.push(key);
    }
  }

  const rendered = String(templateText || "").replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (full, key) => {
      const val = variables[key];
      if (val === undefined || val === null || String(val).trim() === "") {
        return full; // Keep placeholder visible in preview when missing
      }
      return String(val);
    }
  );

  return {
    rendered,
    placeholders,
    missingPlaceholders,
    unsupportedPlaceholders,
    isValid: missingPlaceholders.length === 0,
  };
}

module.exports = {
  normalizePhoneNumber,
  calculateSmsSegments,
  extractPlaceholders,
  renderMessageTemplate,
};
