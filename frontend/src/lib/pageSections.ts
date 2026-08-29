// frontend/src/lib/pageSections.ts
//
// Frontend mirror of backend/src/config/pageSectionsRegistry.js.
// Anchors map to the real <SectionSlot /> markers rendered on each public
// page — never to DOM selectors, CSS classes or array indexes.

export type AnchorKey = string;
export type SectionPlacement = "before" | "after";
export type SectionStatus = "draft" | "published" | "archived";

export type PageSectionAnchor = { key: AnchorKey; label: string };
export type PageSectionPage = {
  key: string;
  label: string;
  anchors: PageSectionAnchor[];
};

export const PAGE_SECTIONS_REGISTRY: PageSectionPage[] = [
  {
    key: "home",
    label: "Homepage",
    anchors: [
      { key: "hero", label: "Hero banner" },
      { key: "intro", label: "Welcome intro" },
      { key: "stats", label: "Stats strip" },
      { key: "promotions", label: "Promo banner" },
      { key: "courses", label: "Courses showcase" },
      { key: "howItWorks", label: "How to join" },
      { key: "gallery", label: "Gallery collage" },
      { key: "youtube", label: "YouTube videos" },
      { key: "instagram", label: "Instagram feed" },
      { key: "cta", label: "Closing CTA" },
      { key: "footer", label: "Footer" },
    ],
  },
  {
    key: "about",
    label: "About",
    anchors: [
      { key: "hero", label: "Hero intro" },
      { key: "stats", label: "Stats strip" },
      { key: "coreConcepts", label: "Core concepts" },
      { key: "missionVision", label: "Mission & vision" },
      { key: "foundersMessage", label: "Center head message" },
      { key: "faculty", label: "Faculty" },
      { key: "achievements", label: "Achievements" },
      { key: "gallery", label: "Gallery" },
      { key: "youtube", label: "YouTube videos" },
      { key: "instagram", label: "Instagram feed" },
      { key: "cta", label: "Closing CTA" },
      { key: "footer", label: "Footer" },
    ],
  },
  {
    key: "contact",
    label: "Contact",
    anchors: [
      { key: "hero", label: "Hero intro" },
      { key: "contactForm", label: "Contact info & form" },
      { key: "map", label: "Map" },
      { key: "footer", label: "Footer" },
    ],
  },
  {
    key: "courses",
    label: "Courses",
    anchors: [
      { key: "hero", label: "Catalog hero & search" },
      { key: "catalog", label: "Course list & filters" },
      { key: "footer", label: "Footer" },
    ],
  },
];

export const SECTION_TYPES: { key: string; label: string; hint: string }[] = [
  { key: "banner", label: "Banner / Announcement", hint: "Slim strip for admissions, notices and quick updates" },
  { key: "promo", label: "Hero / Promotional", hint: "Large image + heading + description + CTA" },
  { key: "imageText", label: "Image + Text", hint: "Image on one side, text on the other" },
  { key: "cta", label: "CTA section", hint: "Centered heading, short text and action buttons" },
  { key: "event", label: "Event", hint: "Title, date, venue, description and registration button" },
  { key: "cards", label: "Cards", hint: "Grid of cards — test series, workshops, features" },
  { key: "video", label: "Video", hint: "YouTube embed + supporting content" },
];

export function pageLabel(pageKey: string): string {
  return PAGE_SECTIONS_REGISTRY.find((p) => p.key === pageKey)?.label ?? pageKey;
}

export function anchorsForPage(pageKey: string): PageSectionAnchor[] {
  return PAGE_SECTIONS_REGISTRY.find((p) => p.key === pageKey)?.anchors ?? [];
}

export function anchorLabel(pageKey: string, anchorKey: string): string {
  return anchorsForPage(pageKey).find((a) => a.key === anchorKey)?.label ?? anchorKey;
}

export function sectionTypeLabel(typeKey: string): string {
  return SECTION_TYPES.find((t) => t.key === typeKey)?.label ?? typeKey;
}

export function positionLabel(pageKey: string, placement: string, anchorKey: string): string {
  return `${placement === "after" ? "After" : "Before"} ${anchorLabel(pageKey, anchorKey)}`;
}

/* ---------------- public section payload ---------------- */

export type DynamicSection = {
  SectionId: number;
  SectionType: string;
  AnchorKey: string;
  Placement: SectionPlacement;
  SortOrder: number;
  Title?: string | null;
  Subtitle?: string | null;
  Description?: string | null;
  ContentJson?: string | null;
  ImageUrl?: string | null;
  AltText?: string | null;
  CtaLabel?: string | null;
  CtaUrl?: string | null;
  SecondaryCtaLabel?: string | null;
  SecondaryCtaUrl?: string | null;
};

export type SectionCard = {
  title?: string;
  description?: string;
  imageUrl?: string;
  imageAlt?: string;
  badge?: string;
  ctaLabel?: string;
  ctaUrl?: string;
};

export type SectionContent = {
  badge?: string;
  theme?: "light" | "dark";
  bgImage?: string;
  imageSide?: "left" | "right";
  imageAlt?: string;
  eventDate?: string;
  eventTime?: string;
  location?: string;
  videoUrl?: string;
  columns?: 2 | 3 | 4;
  cards?: SectionCard[];
};

export function parseSectionContent(section: DynamicSection): SectionContent {
  try {
    if (!section.ContentJson) return {};
    const parsed = JSON.parse(section.ContentJson);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {}; // fail-safe: corrupted content renders as an empty section
  }
}

/* ---------------- safe links ---------------- */

// Mirrors the backend rules — only site-relative paths, http(s),
// mailto: and tel: are ever rendered.
export function safeHref(url?: string | null): string | null {
  const raw = String(url ?? "").trim();
  if (!raw || raw.length > 500) return null;
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  if (/^https?:\/\//i.test(raw)) {
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.toString();
    } catch {
      return null;
    }
    return null;
  }
  if (/^mailto:[^\s<>@]+@[^\s<>]+\.[^\s<>]+$/i.test(raw)) return raw;
  if (/^tel:\+?[0-9\-(). ]+$/i.test(raw)) return raw;
  return null;
}

export function isExternalHref(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

// Only YouTube embeds are permitted (backend stores the canonical
// youtube-nocookie embed URL; this re-checks it before rendering).
export function safeVideoEmbed(url?: string | null): string | null {
  const raw = String(url ?? "").trim();
  if (!raw) return null;
  return /^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]+$/.test(raw) ? raw : null;
}

/* ---------------- site presets reused for CTA shortcuts ----------------
   The institution's existing, already-published contact/social links
   (FloatingContact WhatsApp, social manager profiles) — offered as
   one-click fills in the admin editor so dynamic sections reuse the
   same destinations instead of introducing a second source of truth. */

export const SITE_LINK_PRESETS: { label: string; url: string; group: string }[] = [
  { label: "WhatsApp chat (site number)", url: "https://wa.me/919911011767", group: "Social" },
  { label: "Instagram profile (@citninstitute)", url: "https://www.instagram.com/citninstitute", group: "Social" },
  { label: "YouTube channel (@citninstitute)", url: "https://www.youtube.com/@citninstitute", group: "Social" },
];

export const INTERNAL_PAGE_OPTIONS: { label: string; url: string }[] = [
  { label: "Homepage", url: "/" },
  { label: "About", url: "/about" },
  { label: "Courses", url: "/courses" },
  { label: "Contact", url: "/contact" },
  { label: "Gallery", url: "/gallery" },
  { label: "Admissions", url: "/admissions" },
  { label: "Verify certificate", url: "/verify-certificate" },
];

/* ---------------- limits (mirrors backend MAX) ---------------- */

export const SECTION_LIMITS = {
  name: 200,
  title: 200,
  subtitle: 300,
  description: 5000,
  badge: 60,
  ctaLabel: 80,
  url: 500,
  location: 200,
  eventTime: 60,
  cards: 12,
};
