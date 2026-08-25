"use client";

import { useEffect, useState } from "react";
import DarkCTA from "@/components/DarkCTA";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import { mediaUrl } from "@/lib/cms";

const fallback = [
  { src: "/gallery/classroom1.jpg", alt: "CITN students together on campus", title: "Students" },
  { src: "/gallery/lab.jpg", alt: "CITN computer lab", title: "Computer lab" },
  { src: "/gallery/event.jpg", alt: "CITN faculty and students", title: "Campus moment" },
];

export default function GalleryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [active, setActive] = useState("all");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/public/gallery")
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        if (list.length) {
          setItems(
            list.map((item: any) => ({
              src: mediaUrl(item.ImageUrl),
              alt: item.AltText || item.Title,
              title: item.Title,
              category: item.CategorySlug || "campus",
              description: item.Description,
            }))
          );
          setCategories(
            Array.from(new Set(list.map((i: any) => i.CategorySlug).filter(Boolean)))
          );
        } else {
          setItems(fallback);
        }
      })
      .catch(() => setItems(fallback))
      .finally(() => setLoaded(true));
  }, []);

  const visible =
    active === "all" ? items : items.filter((i) => i.category === active);

  return (
    <main className="bg-[#fafafa]">
      <section className="mesh-grid">
        <div className="page-wrap pt-28 pb-12 md:pt-32">
          <Reveal clip>
            <p className="eyebrow">Campus</p>
            <h1 className="rule-title mt-4 max-w-2xl display-title">Gallery</h1>
            <p className="muted-copy mt-4 max-w-2xl">
              A look inside CITN — classrooms, computer lab and student life.
            </p>
          </Reveal>
          {categories.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              <button
                onClick={() => setActive("all")}
                className={`px-3 py-1 text-sm ${active === "all" ? "bg-neutral-900 text-white" : "border border-neutral-200 bg-white"}`}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActive(cat)}
                  className={`px-3 py-1 text-sm capitalize ${active === cat ? "bg-neutral-900 text-white" : "border border-neutral-200 bg-white"}`}
                >
                  {cat.replace(/-/g, " ")}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="page-wrap pb-16">
        {!loaded ? (
          <div className="grid gap-5 md:grid-cols-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-64 animate-pulse bg-white" />
            ))}
          </div>
        ) : (
          <Stagger className="grid gap-5 md:grid-cols-2" key={active}>
            {visible.map((photo, i) => (
              <figure
                key={`${photo.src}-${i}`}
                className={`card-lift overflow-hidden border border-neutral-200 bg-white ${i === 0 ? "md:col-span-2" : ""}`}
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  className="h-full max-h-[520px] w-full object-cover"
                />
                <figcaption className="border-t border-neutral-200 px-5 py-3 text-sm text-neutral-500">
                  {photo.title || photo.alt}
                </figcaption>
              </figure>
            ))}
          </Stagger>
        )}
      </section>

      <DarkCTA
        title="Come see the campus"
        description="Book a visit and we’ll walk you through the lab, batches and the course that fits you."
        actionLabel="Plan a visit"
      />
    </main>
  );
}
