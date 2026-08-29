"use client";

// SectionSlot — the stable anchor marker placed around an existing page
// section. Renders every published dynamic section targeted at this
// (anchor, placement), ordered by SortOrder. With no matching sections it
// renders NOTHING — pages look exactly the same as before the feature.

import DynamicSectionRenderer from "./DynamicSectionRenderer";
import { usePageSections } from "./DynamicSectionsProvider";

export default function SectionSlot({
  anchor,
  placement = "before",
}: {
  anchor: string;
  placement?: "before" | "after";
}) {
  const { sections } = usePageSections();
  const matches = sections
    .filter((s) => s.AnchorKey === anchor && s.Placement === placement)
    .sort((a, b) => a.SortOrder - b.SortOrder || b.SectionId - a.SectionId);

  if (!matches.length) return null;
  return (
    <>
      {matches.map((section) => (
        <DynamicSectionRenderer key={section.SectionId} section={section} />
      ))}
    </>
  );
}
