"use client";

import { DynamicSection, parseSectionContent } from "@/lib/pageSections";
import { BadgeChip, CtaLink, CtaLinkOutline, DescriptionText, SafeImage } from "../pieces";

/** Image on one side, text on the other. */
export default function ImageTextSection({ section }: { section: DynamicSection }) {
  const content = parseSectionContent(section);
  const imageLeft = content.imageSide === "left";

  return (
    <section className="page-wrap pb-10">
      <div className="grid overflow-hidden border border-neutral-200 bg-white md:grid-cols-2">
        <div className={imageLeft ? "order-first" : "order-last md:order-first"}>
          {section.ImageUrl ? (
            <SafeImage
              src={section.ImageUrl}
              alt={content.imageAlt || section.Title || ""}
              className="h-64 w-full object-cover md:h-full"
            />
          ) : (
            <div className="hidden bg-neutral-100 md:block md:h-full" aria-hidden />
          )}
        </div>
        <div className="flex flex-col justify-center p-8 md:p-12">
          <BadgeChip label={content.badge} />
          <h2 className="mt-3 font-display text-2xl font-semibold leading-tight text-neutral-950 md:text-3xl">
            {section.Title}
          </h2>
          <DescriptionText
            text={section.Subtitle}
            className="mt-2 text-base font-medium text-orange-700"
          />
          <DescriptionText text={section.Description} className="mt-3 max-w-xl" />
          <div className="mt-7 flex flex-wrap gap-3">
            <CtaLink label={section.CtaLabel} url={section.CtaUrl} />
            <CtaLinkOutline label={section.SecondaryCtaLabel} url={section.SecondaryCtaUrl} />
          </div>
        </div>
      </div>
    </section>
  );
}
