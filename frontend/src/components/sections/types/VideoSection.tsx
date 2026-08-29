"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { DynamicSection, parseSectionContent, safeVideoEmbed } from "@/lib/pageSections";
import { BadgeChip, CtaLink, CtaLinkOutline, DescriptionText } from "../pieces";

/** YouTube embed + supporting content. Click-to-load keeps pages fast. */
export default function VideoSection({ section }: { section: DynamicSection }) {
  const content = parseSectionContent(section);
  const embed = safeVideoEmbed(content.videoUrl);
  const [playing, setPlaying] = useState(false);
  const hasText = !!(section.Title || section.Subtitle || section.Description);

  return (
    <section className="page-wrap pb-10">
      <div
        className={`grid items-center gap-8 ${
          embed && hasText ? "lg:grid-cols-[1.15fr_0.85fr]" : ""
        }`}
      >
        {embed ? (
          <div className="relative aspect-video w-full border border-neutral-900 bg-neutral-950">
            {playing ? (
              <iframe
                src={`${embed}?autoplay=1`}
                title={section.Title || "YouTube video"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                loading="lazy"
                className="absolute inset-0 h-full w-full"
              />
            ) : (
              <button
                type="button"
                onClick={() => setPlaying(true)}
                aria-label="Play video"
                className="group absolute inset-0 flex items-center justify-center"
              >
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-orange-500 text-white transition group-hover:scale-110">
                  <Play size={26} className="ml-1" />
                </span>
              </button>
            )}
          </div>
        ) : null}
        {hasText ? (
          <div>
            <BadgeChip label={content.badge} />
            <h2 className="mt-3 font-display text-2xl font-semibold leading-tight text-neutral-950 md:text-3xl">
              {section.Title}
            </h2>
            <DescriptionText
              text={section.Subtitle}
              className="mt-2 text-base font-medium text-orange-700"
            />
            <DescriptionText text={section.Description} className="mt-3" />
            <div className="mt-6 flex flex-wrap gap-3">
              <CtaLink label={section.CtaLabel} url={section.CtaUrl} />
              <CtaLinkOutline
                label={section.SecondaryCtaLabel}
                url={section.SecondaryCtaUrl}
              />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
