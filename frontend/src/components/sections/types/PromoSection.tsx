"use client";

import { DynamicSection, parseSectionContent } from "@/lib/pageSections";
import { BadgeChip, CtaLink, CtaLinkOutline, DescriptionText, SafeImage } from "../pieces";

/** Large promotional section — image + heading + description + CTA. */
export default function PromoSection({ section }: { section: DynamicSection }) {
  const content = parseSectionContent(section);
  const dark = content.theme === "dark";
  const hasBg = !!content.bgImage;
  const imageLeft = content.imageSide === "left";

  // Background-image variant: full-bleed cover with a readable overlay panel.
  if (hasBg && !section.ImageUrl) {
    return (
      <section className="page-wrap pb-10">
        <div className="relative overflow-hidden border border-neutral-900 bg-neutral-950">
          <SafeImage
            src={content.bgImage}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-neutral-950/65" aria-hidden />
          <div className="relative max-w-2xl px-8 py-14 text-white md:px-12 md:py-20">
            <BadgeChip label={content.badge} />
            <h2 className="mt-4 font-display text-3xl font-semibold leading-tight md:text-4xl">
              {section.Title}
            </h2>
            <DescriptionText text={section.Subtitle} className="mt-2 text-lg text-orange-200" />
            <DescriptionText text={section.Description} className="mt-3 text-white/75" />
            <div className="mt-7 flex flex-wrap gap-3">
              <CtaLink label={section.CtaLabel} url={section.CtaUrl} />
              <CtaLinkOutline
                label={section.SecondaryCtaLabel}
                url={section.SecondaryCtaUrl}
                dark
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="page-wrap pb-10">
      <div
        className={`grid items-center gap-8 border bg-white p-6 md:grid-cols-2 md:p-8 ${
          dark ? "border-neutral-900 bg-neutral-950 text-white" : "border-neutral-200"
        }`}
      >
        <div className={imageLeft ? "md:order-first" : "md:order-last"}>
          {section.ImageUrl ? (
            <SafeImage
              src={section.ImageUrl}
              alt={content.imageAlt || section.Title || ""}
              className="aspect-[4/3] w-full border border-neutral-200 object-cover"
            />
          ) : null}
        </div>
        <div>
          <BadgeChip label={content.badge} />
          <h2
            className={`mt-3 font-display text-3xl font-semibold leading-tight md:text-4xl ${
              dark ? "" : "text-neutral-950"
            }`}
          >
            {section.Title}
          </h2>
          <DescriptionText
            text={section.Subtitle}
            className={`mt-2 text-lg ${dark ? "text-orange-300" : "text-orange-700"}`}
          />
          <DescriptionText
            text={section.Description}
            className={`mt-3 max-w-xl ${dark ? "text-white/70" : "text-neutral-500"}`}
          />
          <div className="mt-7 flex flex-wrap gap-3">
            <CtaLink label={section.CtaLabel} url={section.CtaUrl} />
            <CtaLinkOutline
              label={section.SecondaryCtaLabel}
              url={section.SecondaryCtaUrl}
              dark={dark}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
