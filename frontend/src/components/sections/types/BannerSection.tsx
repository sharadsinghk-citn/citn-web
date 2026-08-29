"use client";

import { DynamicSection, parseSectionContent } from "@/lib/pageSections";
import { BadgeChip, CtaLink, CtaLinkOutline, DescriptionText, SafeImage } from "../pieces";

/** Slim announcement strip — admissions, notices, quick updates. */
export default function BannerSection({ section }: { section: DynamicSection }) {
  const content = parseSectionContent(section);
  const dark = content.theme === "dark";
  const hasBg = !!content.bgImage;

  return (
    <section className="page-wrap pb-10">
      <div
        className={`relative overflow-hidden border ${
          dark || hasBg
            ? "border-neutral-900 bg-neutral-950 text-white"
            : "border-orange-200 bg-orange-50 text-neutral-900"
        }`}
      >
        {hasBg ? (
          <>
            <SafeImage
              src={content.bgImage}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-neutral-950/70" aria-hidden />
          </>
        ) : null}
        <div className="relative flex flex-col gap-4 px-6 py-5 md:flex-row md:items-center">
          <BadgeChip label={content.badge} />
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-semibold leading-snug">
              {section.Title}
            </h3>
            <DescriptionText
              text={section.Subtitle || section.Description}
              className={`mt-1 text-sm ${dark || hasBg ? "text-white/70" : "text-neutral-500"}`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3 md:justify-end">
            <CtaLink label={section.CtaLabel} url={section.CtaUrl} />
            <CtaLinkOutline
              label={section.SecondaryCtaLabel}
              url={section.SecondaryCtaUrl}
              dark={dark || hasBg}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
