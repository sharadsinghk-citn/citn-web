"use client";

import { DynamicSection, parseSectionContent } from "@/lib/pageSections";
import { BadgeChip, CtaTextLink, DescriptionText, SafeImage } from "../pieces";

/** Grid of cards — test series, workshops, features, announcements. */
export default function CardsSection({ section }: { section: DynamicSection }) {
  const content = parseSectionContent(section);
  const cards = (content.cards || []).slice(0, 12);
  if (!section.Title && !section.Description && cards.length === 0) return null;

  const cols = content.columns === 2 || content.columns === 4 ? content.columns : 3;
  const colsClass = cols === 2 ? "sm:grid-cols-2" : cols === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2 lg:grid-cols-3";

  return (
    <section className="page-wrap pb-10">
      {section.Title || section.Description ? (
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <BadgeChip label={content.badge} />
          <h2 className="mt-3 display-title">{section.Title}</h2>
          <DescriptionText text={section.Description} className="muted-copy mt-3" />
        </div>
      ) : null}
      {cards.length ? (
        <div className={`grid gap-px border border-neutral-200 bg-neutral-200 ${colsClass}`}>
          {cards.map((card, i) => (
            <article key={i} className="flex flex-col bg-white p-6">
              {card.imageUrl ? (
                <SafeImage
                  src={card.imageUrl}
                  alt={card.imageAlt || card.title || ""}
                  className="mb-5 aspect-[16/10] w-full border border-neutral-200 object-cover"
                />
              ) : null}
              <BadgeChip label={card.badge} />
              {card.title ? (
                <h3 className="mt-3 font-display text-lg font-semibold text-neutral-950">
                  {card.title}
                </h3>
              ) : null}
              <DescriptionText text={card.description} className="mt-2 flex-1 text-sm leading-relaxed text-neutral-500" />
              <div>
                <CtaTextLink label={card.ctaLabel} url={card.ctaUrl} />
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
