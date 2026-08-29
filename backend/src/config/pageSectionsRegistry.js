// backend/src/config/pageSectionsRegistry.js
//
// Single source of truth for the Dynamic Page Sections feature.
// Defines which public pages support dynamic sections, the STABLE anchor
// keys available on each page (mirroring the real <SectionSlot /> markers
// rendered by the Next.js frontend), and the supported section types.
//
// IMPORTANT: keep the anchor keys in sync with
// frontend/src/lib/pageSections.ts — anchors must map to real sections on
// the real pages. Never use array indexes or DOM selectors for placement.

const PAGES = [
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

const SECTION_TYPES = [
  { key: "banner", label: "Banner / Announcement" },
  { key: "promo", label: "Hero / Promotional" },
  { key: "imageText", label: "Image + Text" },
  { key: "cta", label: "CTA section" },
  { key: "event", label: "Event" },
  { key: "cards", label: "Cards" },
  { key: "video", label: "Video" },
];

const PLACEMENTS = [
  { key: "before", label: "Before" },
  { key: "after", label: "After" },
];

const STATUSES = ["draft", "published", "archived"];

function findPage(pageKey) {
  return PAGES.find((p) => p.key === pageKey) || null;
}

function findSectionType(typeKey) {
  return SECTION_TYPES.find((t) => t.key === typeKey) || null;
}

function anchorExists(pageKey, anchorKey) {
  const page = findPage(pageKey);
  if (!page) return false;
  return page.anchors.some((a) => a.key === anchorKey);
}

// Numeric position of an anchor inside its page — used for a deterministic
// ORDER BY in SQL without hardcoding indexes anywhere else.
function anchorOrderMap(pageKey) {
  const page = findPage(pageKey);
  const map = {};
  if (page) page.anchors.forEach((a, i) => { map[a.key] = i; });
  return map;
}

module.exports = {
  PAGES,
  SECTION_TYPES,
  PLACEMENTS,
  STATUSES,
  findPage,
  findSectionType,
  anchorExists,
  anchorOrderMap,
};
