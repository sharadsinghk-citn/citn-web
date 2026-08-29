"use client";

import { CalendarClock, MapPin } from "lucide-react";
import { DynamicSection, parseSectionContent } from "@/lib/pageSections";
import { BadgeChip, CtaLink, CtaLinkOutline, DescriptionText, SafeImage } from "../pieces";

function formatDateParts(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    day: date.toLocaleDateString("en-IN", { day: "2-digit" }),
    month: date.toLocaleDateString("en-IN", { month: "short" }).toUpperCase(),
    year: date.getFullYear(),
  };
}

/** Event — title, date, time, venue, description and registration CTA. */
export default function EventSection({ section }: { section: DynamicSection }) {
  const content = parseSectionContent(section);
  const date = formatDateParts(content.eventDate);

  return (
    <section className="page-wrap pb-10">
      <div className="grid overflow-hidden border border-neutral-200 bg-white md:grid-cols-[auto_1fr]">
        {date ? (
          <div className="flex items-center gap-4 border-b border-neutral-200 bg-orange-500 px-8 py-6 text-white md:flex-col md:items-center md:justify-center md:gap-0 md:border-b-0 md:border-r md:px-10 md:py-8 md:text-center">
            <span className="font-display text-4xl font-semibold leading-none">{date.day}</span>
            <span className="mt-1 text-xs font-semibold uppercase tracking-[0.2em]">
              {date.month} {date.year}
            </span>
          </div>
        ) : null}
        <div className="p-8 md:p-10">
          <BadgeChip label={content.badge} />
          <h2 className="mt-3 font-display text-2xl font-semibold leading-tight text-neutral-950 md:text-3xl">
            {section.Title}
          </h2>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-neutral-600">
            {content.eventTime ? (
              <span className="inline-flex items-center gap-2">
                <CalendarClock size={15} className="text-orange-600" />
                {content.eventTime}
              </span>
            ) : null}
            {content.location ? (
              <span className="inline-flex items-center gap-2">
                <MapPin size={15} className="text-orange-600" />
                {content.location}
              </span>
            ) : null}
          </div>
          <DescriptionText text={section.Description} className="mt-4 max-w-2xl" />
          {section.ImageUrl ? (
            <SafeImage
              src={section.ImageUrl}
              alt={content.imageAlt || section.Title || ""}
              className="mt-6 aspect-[21/9] w-full border border-neutral-200 object-cover"
            />
          ) : null}
          <div className="mt-7 flex flex-wrap gap-3">
            <CtaLink label={section.CtaLabel || "Register Now"} url={section.CtaUrl} />
            <CtaLinkOutline
              label={section.SecondaryCtaLabel}
              url={section.SecondaryCtaUrl}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
