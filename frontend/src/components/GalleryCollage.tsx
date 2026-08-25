"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Reveal from "@/components/motion/Reveal";
import { mediaUrl, pickGalleryItems, type PublicGalleryItem } from "@/lib/cms";

export default function GalleryCollage() {
  const [items, setItems] = useState<PublicGalleryItem[]>(() =>
    pickGalleryItems([], 5)
  );

  useEffect(() => {
    fetch("/api/public/gallery")
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setItems(pickGalleryItems(list, 5));
      })
      .catch(() => setItems(pickGalleryItems([], 5)));
  }, []);

  return (
    <section className="border-y border-neutral-200 bg-[#fafafa]">
      <div className="page-wrap py-16 md:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <Reveal>
            <CollageFrame items={items} />
          </Reveal>

          <Reveal delay={0.08}>
            <p className="eyebrow">Life at CITN</p>
            <h2 className="rule-title mt-4 font-display text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl">
              Learning happens beyond the classroom
            </h2>
            <p className="mt-5 max-w-md text-base leading-relaxed text-neutral-500">
              At CITN, students learn through practical classes, workshops,
              activities and everyday interaction with experienced mentors. Our
              classrooms are designed to create a supportive environment where
              students can build skills, confidence and a stronger path toward
              their future.
            </p>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-neutral-500">
              Take a look at the people, places and moments that make CITN a
              learning community.
            </p>
            <Link
              href="/gallery"
              className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-orange-700 hover:text-orange-800"
            >
              Explore Our Gallery
              <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function CollageFrame({ items }: { items: PublicGalleryItem[] }) {
  const photos = items.slice(0, 5);
  const five = photos.length >= 5;

  return (
    <div
      className={`grid h-[230px] grid-rows-2 gap-2 sm:h-[280px] lg:h-[320px] ${
        five ? "grid-cols-6" : "grid-cols-4"
      }`}
    >
      {photos[0] && (
        <figure
          className={`relative row-span-2 overflow-hidden border border-neutral-200 bg-neutral-100 ${
            five ? "col-span-3" : "col-span-2"
          }`}
        >
          <CollageImage item={photos[0]} />
        </figure>
      )}
      {photos[1] && (
        <figure
          className={`relative overflow-hidden border border-neutral-200 bg-neutral-100 ${
            five ? "col-span-3" : photos[2] ? "col-span-2" : "col-span-2 row-span-2"
          }`}
        >
          <CollageImage item={photos[1]} />
        </figure>
      )}
      {photos[2] && (
        <figure
          className={`relative overflow-hidden border border-neutral-200 bg-neutral-100 ${
            five ? "col-span-1" : photos[3] ? "col-span-1" : "col-span-2"
          }`}
        >
          <CollageImage item={photos[2]} />
        </figure>
      )}
      {photos[3] && (
        <figure
          className={`relative overflow-hidden border border-neutral-200 bg-neutral-100 ${
            five ? "col-span-1" : "col-span-1"
          }`}
        >
          <CollageImage item={photos[3]} />
        </figure>
      )}
      {photos[4] && (
        <figure className="relative col-span-1 overflow-hidden border border-neutral-200 bg-neutral-100">
          <CollageImage item={photos[4]} />
        </figure>
      )}
    </div>
  );
}

function CollageImage({ item }: { item: PublicGalleryItem }) {
  return (
    <img
      src={mediaUrl(item.ImageUrl)}
      alt={item.AltText || item.Title || "CITN campus"}
      className="h-full w-full object-cover"
    />
  );
}
