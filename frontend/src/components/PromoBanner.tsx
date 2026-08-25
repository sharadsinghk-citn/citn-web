"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { mediaUrl } from "@/lib/cms";
import Reveal from "@/components/motion/Reveal";

export default function PromoBanner() {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/public/homepage")
      .then((r) => r.json())
      .then((data) => setItems(Array.isArray(data?.promotions) ? data.promotions : []))
      .catch(() => setItems([]));
  }, []);

  if (!items.length) return null;
  const promo = items[0];

  return (
    <section className="page-wrap pb-10">
      <Reveal clip>
        <div className="overflow-hidden border border-neutral-900 bg-[#111827] text-white md:flex">
          {promo.ImageUrl ? (
            <img
              src={mediaUrl(promo.ImageUrl)}
              alt={promo.Title}
              className="h-48 w-full object-cover md:h-auto md:w-2/5"
            />
          ) : null}
          <div className="flex flex-1 flex-col justify-center p-8">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-300">
              Announcement
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold">
              {promo.Title}
            </h2>
            {promo.Subtitle ? <p className="mt-2 text-white/70">{promo.Subtitle}</p> : null}
            {promo.CtaUrl ? (
              <Link href={promo.CtaUrl} className="btn-primary mt-5 w-fit">
                {promo.CtaText || "Learn more"}
              </Link>
            ) : null}
          </div>
        </div>
      </Reveal>
    </section>
  );
}
