"use client";

import { useEffect, useState } from "react";
import { Instagram } from "lucide-react";
import { mediaUrl } from "@/lib/cms";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";

export default function SocialFeed({
  placement = "homepage",
  title = "From CITN",
}: {
  placement?: string;
  title?: string;
}) {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    fetch(`/api/public/social?placement=${placement}`)
      .then((r) => r.json())
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch(() => setItems([]));
  }, [placement]);

  if (!items.length) return null;

  return (
    <section className="section-pad bg-white">
      <div className="page-wrap">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <p className="eyebrow">Instagram</p>
          <h2 className="mt-3 display-title">{title}</h2>
        </Reveal>
        <Stagger className="grid gap-5 md:grid-cols-3">
          {items.slice(0, 6).map((item) => (
            <a
              key={item.SocialId}
              href={item.Url}
              target="_blank"
              rel="noreferrer"
              className="card-lift overflow-hidden border border-neutral-200 bg-white"
            >
              <div className="relative aspect-square bg-neutral-100">
                {item.ThumbnailUrl ? (
                  <img
                    src={mediaUrl(item.ThumbnailUrl)}
                    alt={item.Title || "CITN Instagram"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-neutral-400">
                    <Instagram size={36} />
                  </div>
                )}
              </div>
              <div className="p-4">
                <p className="font-medium text-neutral-950">{item.Title || "View on Instagram"}</p>
                {item.Caption ? (
                  <p className="mt-1 line-clamp-2 text-sm text-neutral-500">{item.Caption}</p>
                ) : null}
                <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-orange-700">
                  <Instagram size={14} /> View on Instagram
                </p>
              </div>
            </a>
          ))}
        </Stagger>
      </div>
    </section>
  );
}
