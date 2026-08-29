"use client";

// DynamicSectionRenderer — maps a section record to its trusted React
// component. Database content is plain text + validated URLs only; it is
// NEVER rendered as raw HTML (React escaping + structured components).
//
// Fail-safe behaviour (spec §23):
//  - unsupported section type  → renders nothing
//  - missing image / CTA       → that piece is skipped
//  - invalid dates / content   → parser falls back to {}
//  - a throwing component      → caught by the error boundary, page continues

import React from "react";
import { DynamicSection } from "@/lib/pageSections";
import BannerSection from "./types/BannerSection";
import PromoSection from "./types/PromoSection";
import ImageTextSection from "./types/ImageTextSection";
import CTASection from "./types/CTASection";
import EventSection from "./types/EventSection";
import CardsSection from "./types/CardsSection";
import VideoSection from "./types/VideoSection";

const TYPE_MAP: Record<string, React.ComponentType<{ section: DynamicSection }>> = {
  banner: BannerSection,
  promo: PromoSection,
  imageText: ImageTextSection,
  cta: CTASection,
  event: EventSection,
  cards: CardsSection,
  video: VideoSection,
};

class SectionErrorBoundary extends React.Component<
  { children: React.ReactNode; sectionId: number },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    // One bad section must never break the whole public page.
    console.error(`[page-sections] section ${this.props.sectionId} failed to render — skipped.`, error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function DynamicSectionRenderer({ section }: { section: DynamicSection }) {
  const Component = TYPE_MAP[section?.SectionType];
  if (!Component || !section?.SectionId) return null;
  return (
    <SectionErrorBoundary sectionId={section.SectionId}>
      <div data-dynamic-section={section.SectionId}>
        <Component section={section} />
      </div>
    </SectionErrorBoundary>
  );
}
