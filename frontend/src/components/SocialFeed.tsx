"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Instagram } from "lucide-react";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import { mediaUrl, type PublicSocialItem } from "@/lib/cms";

const INSTAGRAM_PROFILE = "https://www.instagram.com/citninstitute";

function typeLabel(item: PublicSocialItem) {
  const platform = item.Platform || "Instagram";
  const type = String(item.ContentType || "post").replace(/s$/, "");
  return `${platform} / ${type}`;
}

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function SocialFeed({
  placement = "homepage",
  title = "From CITN",
}: {
  placement?: string;
  title?: string;
}) {
  const [items, setItems] = useState<PublicSocialItem[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch(`/api/public/social?placement=${placement}`)
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        const featured = list.filter((item) => !!item.Featured);
        const rest = list.filter((item) => !item.Featured);
        setItems([...featured, ...rest].slice(0, 6));
      })
      .catch(() => setItems([]))
      .finally(() => setLoaded(true));
  }, [placement]);

  if (loaded && items.length === 0) return null;

  return (
    <section className="bg-white">
      <div className="page-wrap py-16 md:py-20">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">Latest from CITN</p>
          <h2 className="mt-3 display-title">{title}</h2>
          <p className="muted-copy mt-3">
            See what’s happening across our classrooms, workshops, events and
            student community.
          </p>
        </Reveal>

        {!loaded ? (
          <div className="mt-10 grid gap-px border border-neutral-200 bg-neutral-200 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse bg-white" />
            ))}
          </div>
        ) : (
          <Stagger className="mt-10 grid gap-px border border-neutral-200 bg-neutral-200 md:grid-cols-3">
            {items.map((item) => {
              const date = formatDate(item.PublishDate || item.CreatedOn);
              return (
                <a
                  key={item.SocialId}
                  href={item.Url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col bg-white transition hover:bg-neutral-50"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-neutral-100">
                    {item.ThumbnailUrl ? (
                      <img
                        src={mediaUrl(item.ThumbnailUrl)}
                        alt={item.Title || "CITN social post"}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 text-neutral-400">
                        <Instagram size={28} />
                        <span className="text-xs uppercase tracking-[0.16em]">
                          {item.Platform || "Instagram"}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-orange-700">
                      {typeLabel(item)}
                    </p>
                    <h3 className="mt-2 text-base font-semibold text-neutral-950">
                      {item.Title || "View post"}
                    </h3>
                    {item.Caption ? (
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-neutral-500">
                        {item.Caption}
                      </p>
                    ) : null}
                    {date ? (
                      <p className="mt-3 text-xs text-neutral-400">{date}</p>
                    ) : null}
                    <p className="mt-auto pt-4 inline-flex items-center gap-1 text-sm font-semibold text-neutral-950">
                      View Post
                      <ArrowUpRight size={14} />
                    </p>
                  </div>
                </a>
              );
            })}
          </Stagger>
        )}

        <div className="mt-0 flex flex-col items-center justify-between gap-3 border border-t-0 border-neutral-200 bg-neutral-950 px-6 py-5 text-white sm:flex-row">
          <p className="text-sm font-medium tracking-wide">@ CITN</p>
          <a
            href={INSTAGRAM_PROFILE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-orange-300 hover:text-orange-200"
          >
            Follow our journey
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>
    </section>
  );
}
