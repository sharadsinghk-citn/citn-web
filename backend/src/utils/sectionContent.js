// backend/src/utils/sectionContent.js
//
// Pure validation/sanitisation helpers for Dynamic Page Sections.
// Security rules enforced here:
//   - URLs: only site-relative paths (starting with a single "/"),
//     http(s) absolute URLs, mailto: and tel: are accepted.
//     javascript:, data:, vbscript: and everything else is rejected.
//   - Video embeds: YouTube only (parsed to a canonical embed URL —
//     the raw admin-supplied URL is never rendered).//   - Text: control characters stripped, hard length caps.
//   - contentJson: parsed, key-filtered per section type, size-capped,
//     never stored or rendered as raw HTML (frontend renders structured
//     React components only).
// No database / network access — everything here is unit-testable.

const MAX = {
  name: 200,
  title: 200,
  subtitle: 300,
  description: 5000,
  badge: 60,
  ctaLabel: 80,
  url: 500,
  location: 200,
  eventTime: 60,
  cardTitle: 150,
  cardDescription: 600,
  cardBadge: 40,
  cards: 12,
  contentJsonBytes: 64 * 1024,
};

/* ---------------- URLs ---------------- */

function sanitizeUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (raw.length > MAX.url) return null;
  // Site-relative path ("/courses") — but not protocol-relative ("//evil.com")
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  // Absolute http(s)
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.toString();
      }
    } catch {
      /* fall through */
    }
    return null;
  }
  if (/^mailto:[^\s<>@]+@[^\s<>]+$/i.test(raw)) return raw;
  if (/^tel:\+?[0-9\-(). ]+$/i.test(raw)) return raw;
  return null; // javascript:, data:, anything else → rejected
}

function isExternalUrl(url) {
  return /^https?:\/\//i.test(String(url || ""));
}

/* ---------------- Text ---------------- */

function sanitizeText(value, maxLength) {
  const raw = String(value ?? "");
  // strip control chars (except \n \t \r) — plain text only, no markup
  const clean = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  const capped = clean.slice(0, maxLength);
  return capped.trim() === "" ? null : capped;
}

/* ---------------- Video (YouTube only) ---------------- */

function parseYouTubeEmbed(url) {
  const value = String(url || "").trim();
  if (!value) return null;
  let id = null;
  const shorts = value.match(/youtube\.com\/shorts\/([A-Za-z0-9_-]{6,})/i);
  const live = value.match(/youtube\.com\/live\/([A-Za-z0-9_-]{6,})/i);
  const embed = value.match(/youtube(?:-nocookie)?\.com\/embed\/([A-Za-z0-9_-]{6,})/i);
  const watch = value.match(/[?&]v=([A-Za-z0-9_-]{6,})/i);
  const short = value.match(/youtu\.be\/([A-Za-z0-9_-]{6,})/i);
  if (shorts) id = shorts[1];
  else if (live) id = live[1];
  else if (embed) id = embed[1];
  else if (watch) id = watch[1];
  else if (short) id = short[1];
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

/* ---------------- Dates ---------------- */

// Accepts ISO strings / datetime-local strings; returns ISO string or null.
function sanitizeDateTime(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/* ---------------- contentJson ---------------- */

function cleanCard(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = sanitizeText(raw.title, MAX.cardTitle);
  const description = sanitizeText(raw.description, MAX.cardDescription);
  const imageUrl = sanitizeUrl(raw.imageUrl);
  const ctaLabel = sanitizeText(raw.ctaLabel, MAX.ctaLabel);
  const ctaUrl = sanitizeUrl(raw.ctaUrl);
  const badge = sanitizeText(raw.badge, MAX.cardBadge);
  if (!title && !description && !imageUrl) return null;
  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(badge ? { badge } : {}),
    ...(ctaLabel && ctaUrl ? { ctaLabel, ctaUrl } : {}),
  };
}

// Validates + normalises the flexible per-type content object.
// Returns { ok: true, value } or { ok: false, error }.
function buildContentJson(sectionType, input) {
  let raw = input;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: true, value: null };
    if (trimmed.length > MAX.contentJsonBytes) {
      return { ok: false, error: "Content is too large" };
    }
    try {
      raw = JSON.parse(trimmed);
    } catch {
      return { ok: false, error: "Content must be valid JSON" };
    }
  }
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Content must be a JSON object" };
  }

  const out = {};

  // Common optional fields
  const badge = sanitizeText(raw.badge, MAX.badge);
  if (badge) out.badge = badge;
  if (raw.theme === "dark") out.theme = "dark";

  if (sectionType === "banner" || sectionType === "promo" || sectionType === "cta") {
    const bgImage = sanitizeUrl(raw.bgImage);
    if (bgImage) out.bgImage = bgImage;
  }

  if (sectionType === "promo" || sectionType === "imageText") {
    if (raw.imageSide === "left" || raw.imageSide === "right") {
      out.imageSide = raw.imageSide;
    }
    const imageAlt = sanitizeText(raw.imageAlt, 300);
    if (imageAlt) out.imageAlt = imageAlt;
  }

  if (sectionType === "event") {
    const eventDate = sanitizeDateTime(raw.eventDate);
    if (eventDate) out.eventDate = eventDate;
    const eventTime = sanitizeText(raw.eventTime, MAX.eventTime);
    if (eventTime) out.eventTime = eventTime;
    const location = sanitizeText(raw.location, MAX.location);
    if (location) out.location = location;
  }

  if (sectionType === "video") {
    if (raw.videoUrl) {
      const videoUrl = parseYouTubeEmbed(raw.videoUrl);
      if (!videoUrl) {
        return { ok: false, error: "Only YouTube video URLs are supported" };
      }
      out.videoUrl = videoUrl;
    }
  }

  if (sectionType === "cards") {
    if (raw.columns === 2 || raw.columns === 3 || raw.columns === 4) {
      out.columns = raw.columns;
    }
    if (raw.cards !== undefined) {
      if (!Array.isArray(raw.cards)) {
        return { ok: false, error: "cards must be a list" };
      }
      if (raw.cards.length > MAX.cards) {
        return { ok: false, error: `A section supports up to ${MAX.cards} cards` };
      }
      const cards = raw.cards.map(cleanCard).filter(Boolean);
      if (cards.length) out.cards = cards;
    }
  }

  const serialized = JSON.stringify(out);
  if (serialized.length > MAX.contentJsonBytes) {
    return { ok: false, error: "Content is too large" };
  }
  return { ok: true, value: Object.keys(out).length ? out : null };
}

module.exports = {
  MAX,
  sanitizeUrl,
  sanitizeText,
  sanitizeDateTime,
  parseYouTubeEmbed,
  buildContentJson,
  isExternalUrl,
};
