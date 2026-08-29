"use client";

import { DynamicSection, parseSectionContent } from "@/lib/pageSections";
import { BadgeChip, CtaLink, CtaLinkOutline, DescriptionText, SafeImage } from "../pieces";

/** Centered call-to-action band — heading, short text, buttons. */
export default function CTASection({ section }: { section: DynamicSection }) {
  const content = parseSectionContent(section);
  const dark = content.theme !== "light"; // CTA defaults to the dark band look
  const hasBg = !!content.bgImage;

  return (
    <section className="page-wrap pb-10">
      <div
        className={`relative overflow-hidden border px-8 py-14 text-center md:px-12 md:py-20 ${
          dark ? "border-neutral-900 bg-neutral-950 text-white" : "border-neutral-200 bg-white"
        }`}
      >
        {hasBg ? (
          <>
            <SafeImage
              src={content.bgImage}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div
              className={`absolute inset-0 ${dark ? "bg-neutral-950/75" : "bg-white/80"}`}
              aria-hidden
            />
          </>
        ) : null}
        <div className="relative mx-auto max-w-2xl">
          <BadgeChip label={content.badge} />
          <h2 className="mt-4 font-display text-3xl font-semibold leading-tight md:text-4xl">
            {section.Title}
          </h2>
          <DescriptionText
            text={section.Subtitle}
            className={`mt-2 text-lg ${dark ? "text-orange-300" : "text-orange-700"}`}
          />
          <DescriptionText
            text={section.Description}
            className={`mt-3 ${dark ? "text-white/75" : "text-neutral-500"}`}
          />
          <div className="mt-8 flex flex-wrap justify-center gap-3">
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
