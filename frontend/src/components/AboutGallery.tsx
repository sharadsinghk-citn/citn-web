"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import { mediaUrl, pickGalleryItems, type PublicGalleryItem } from "@/lib/cms";

export default function AboutGallery() {
  const [items, setItems] = useState<PublicGalleryItem[]>(() =>
    pickGalleryItems([], 6)
  );

  useEffect(() => {
    fetch("/api/public/gallery")
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setItems(pickGalleryItems(list, 6));
      })
      .catch(() => setItems(pickGalleryItems([], 6)));
  }, []);

  return (
    <section id="gallery" className="page-wrap scroll-mt-28 pb-16">
      <Reveal className="max-w-2xl">
        <p className="eyebrow">Life at CITN</p>
        <h2 className="mt-3 display-title">CITN through the years</h2>
        <p className="muted-copy mt-3">
          A compact look at classrooms, workshops and everyday campus life —
          the people and places that shape learning at CITN.
        </p>
      </Reveal>

      <Stagger className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3">
        {items.map((item, i) => (
          <figure
            key={item.GalleryId || `${item.ImageUrl}-${i}`}
            className="overflow-hidden border border-neutral-200 bg-neutral-100"
          >
            <img
              src={mediaUrl(item.ImageUrl)}
              alt={item.AltText || item.Title || "CITN campus"}
              className="h-36 w-full object-cover md:h-40"
            />
          </figure>
        ))}
      </Stagger>

      <Reveal className="mt-6">
        <Link
          href="/gallery"
          className="inline-flex items-center gap-2 text-sm font-semibold text-orange-700 hover:text-orange-800"
        >
          Explore Our Gallery
          <ArrowRight size={16} />
        </Link>
      </Reveal>
    </section>
  );
}
