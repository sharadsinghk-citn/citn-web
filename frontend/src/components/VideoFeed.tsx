"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, Play, X, Youtube } from "lucide-react";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import { mediaUrl, youtubeEmbedUrl, type PublicSocialItem } from "@/lib/cms";

const YOUTUBE_CHANNEL = "https://www.youtube.com/@citninstitute";

function typeLabel(item: PublicSocialItem) {
  const type = String(item.ContentType || "video").toLowerCase();
  if (type === "shorts") return "YouTube / Short";
  if (type === "live") return "YouTube / Live";
  return "YouTube / Video";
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

export default function VideoFeed({
  placement = "homepage",
  title = "Watch CITN",
}: {
  placement?: string;
  title?: string;
}) {
  const [items, setItems] = useState<PublicSocialItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState<PublicSocialItem | null>(null);

  useEffect(() => {
    fetch(`/api/public/videos?placement=${placement}`)
      .then((r) => r.json())
      .then((data) => {
        const list: PublicSocialItem[] = Array.isArray(data) ? data : [];
        const featured = list.filter((item) => !!item.Featured);
        const rest = list.filter((item) => !item.Featured);
        setItems([...featured, ...rest].slice(0, 6));
      })
      .catch(() => setItems([]))
      .finally(() => setLoaded(true));
  }, [placement]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
    };
    if (active) {
      document.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [active]);

  if (loaded && items.length === 0) return null;

  return (
    <section className="bg-neutral-50">
      <div className="page-wrap py-16 md:py-20">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">Watch & learn</p>
          <h2 className="mt-3 display-title">{title}</h2>
          <p className="muted-copy mt-3">
            Walk through our campus, classrooms, workshops and student life —
            straight from the CITN YouTube channel.
          </p>
        </Reveal>

        {!loaded ? (
          <div className="mt-10 grid gap-px border border-neutral-200 bg-neutral-200 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse bg-white" />
            ))}
          </div>
        ) : (
          <Stagger className="mt-10 grid gap-6 md:grid-cols-3">
            {items.map((item) => {
              const date = formatDate(item.PublishDate || item.CreatedOn);
              return (
                <button
                  key={item.SocialId}
                  onClick={() => setActive(item)}
                  className="group flex flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white text-left transition hover:border-orange-300 hover:shadow-lg"
                >
                  <div className="relative aspect-video overflow-hidden bg-neutral-900">
                    {item.ThumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={mediaUrl(item.ThumbnailUrl)}
                        alt={item.Title || "CITN YouTube video"}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 text-neutral-500">
                        <Youtube size={32} />
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/20">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg transition group-hover:scale-110">
                        <Play size={24} className="ml-1 fill-white" />
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-red-700">
                      {typeLabel(item)}
                    </p>
                    <h3 className="mt-2 text-base font-semibold text-neutral-950">
                      {item.Title || "Watch video"}
                    </h3>
                    {item.Caption ? (
                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-neutral-500">
                        {item.Caption}
                      </p>
                    ) : null}
                    {date ? (
                      <p className="mt-3 text-xs text-neutral-400">{date}</p>
                    ) : null}
                    <p className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-neutral-950">
                      Watch now
                      <ArrowUpRight size={14} />
                    </p>
                  </div>
                </button>
              );
            })}
          </Stagger>
        )}

        <div className="mt-6 flex flex-col items-center justify-between gap-3 rounded-b-xl border border-t-0 border-neutral-200 bg-neutral-950 px-6 py-5 text-white sm:flex-row">
          <p className="inline-flex items-center gap-2 text-sm font-medium tracking-wide">
            <Youtube size={18} className="text-red-500" /> CITN on YouTube
          </p>
          <a
            href={YOUTUBE_CHANNEL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-red-400 hover:text-red-300"
          >
            Subscribe to our channel
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>

      {active && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4"
          onClick={() => setActive(null)}
        >
          <div
            className="relative w-full max-w-4xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setActive(null)}
              className="absolute -top-11 right-0 inline-flex items-center gap-1 text-sm font-medium text-white hover:text-neutral-300"
            >
              Close <X size={18} />
            </button>
            <div className="aspect-video w-full overflow-hidden rounded-lg bg-black shadow-2xl">
              <iframe
                className="h-full w-full"
                src={`${youtubeEmbedUrl(active)}?autoplay=1&rel=0`}
                title={active.Title || "YouTube video"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
            <div className="mt-3 text-white">
              <h3 className="text-lg font-semibold">{active.Title || "Watch video"}</h3>
              {active.Caption ? (
                <p className="mt-1 text-sm text-neutral-300">{active.Caption}</p>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
