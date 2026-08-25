"use client";

import Image from "next/image";
import { useEffect, useState, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useGSAP } from "@gsap/react";
import { mediaUrl } from "@/lib/cms";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";

const desktopBanners = [
  "/HomeBanner/11.png",
  "/HomeBanner/222.png",
  "/HomeBanner/333.png",
  "/HomeBanner/1.png",
];

const mobileBanners = [
  "/HomeBanner/mob11.png",
  "/HomeBanner/mob2.png",
  "/HomeBanner/mob3.png",
];

export default function HomeBannerSlider() {
  const [index, setIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [cmsBanners, setCmsBanners] = useState<string[]>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);
  const rootRef = useRef<HTMLElement>(null);

  const fallback = isMobile ? mobileBanners : desktopBanners;
  const banners = cmsBanners.length ? cmsBanners : fallback;

  useEffect(() => {
    fetch("/api/public/homepage")
      .then((r) => r.json())
      .then((data) => {
        const slides = Array.isArray(data?.slides) ? data.slides : [];
        const urls = slides
          .map((s: { ImageUrl?: string }) => mediaUrl(s.ImageUrl))
          .filter(Boolean);
        setCmsBanners(urls);
      })
      .catch(() => setCmsBanners([]));
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const startAutoSlide = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 3800);
  };

  const stopAutoSlide = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  useEffect(() => {
    setIndex(0);
    startAutoSlide();
    return stopAutoSlide;
  }, [banners.length]);

  useGSAP(
    () => {
      ensureGsap();
      const track = trackRef.current;
      if (!track) return;
      gsap.to(track, {
        xPercent: -100 * index,
        duration: prefersReducedMotion() ? 0 : 0.85,
        ease: "power3.inOut",
      });
    },
    { dependencies: [index, banners.length] }
  );

  useGSAP(
    () => {
      ensureGsap();
      const bar = progressRef.current;
      if (!bar) return;
      gsap.killTweensOf(bar);
      if (prefersReducedMotion()) {
        gsap.set(bar, { scaleX: 1 });
        return;
      }
      gsap.fromTo(
        bar,
        { scaleX: 0 },
        { scaleX: 1, duration: 3.8, ease: "none" }
      );
    },
    { dependencies: [index, banners.length] }
  );

  useGSAP(
    () => {
      ensureGsap();
      const root = rootRef.current;
      if (!root || prefersReducedMotion()) return;
      gsap.fromTo(
        root,
        { clipPath: "inset(0 0 18% 0)", opacity: 0.6 },
        { clipPath: "inset(0 0 0% 0)", opacity: 1, duration: 1, ease: "power3.out" }
      );
    },
    { scope: rootRef }
  );

  const prevSlide = () =>
    setIndex((prev) => (prev - 1 + banners.length) % banners.length);
  const nextSlide = () => setIndex((prev) => (prev + 1) % banners.length);

  return (
    <section ref={rootRef} className="relative w-full overflow-hidden pt-[72px]">
      <div
        className="group relative mx-auto w-full overflow-hidden"
        onMouseEnter={stopAutoSlide}
        onMouseLeave={startAutoSlide}
      >
        <div ref={trackRef} className="flex will-change-transform">
          {banners.map((banner, i) => (
            <div
              key={banner}
              className="relative aspect-[2.25/1] w-full shrink-0 md:aspect-[2880/544]"
            >
              {banner.startsWith("http") || banner.startsWith("/images/") ? (
                <img
                  src={banner}
                  alt={`CITN Institute highlight ${i + 1}`}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              ) : (
                <Image
                  src={banner}
                  alt={`CITN Institute highlight ${i + 1}`}
                  fill
                  className="object-cover"
                  priority={i === 0}
                  sizes="(max-width: 768px) 100vw, 1920px"
                />
              )}
            </div>
          ))}
        </div>

        {!isMobile && (
          <>
            <button
              onClick={prevSlide}
              aria-label="Previous banner"
              className="absolute left-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-neutral-200 bg-white text-ink opacity-0 transition group-hover:opacity-100"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={nextSlide}
              aria-label="Next banner"
              className="absolute right-4 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-neutral-200 bg-white text-ink opacity-0 transition group-hover:opacity-100"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}

        {banners.length > 1 && (
          <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 gap-2 md:bottom-5">
            {banners.map((_, i) => (
              <button
                key={i}
                onClick={() => setIndex(i)}
                aria-label={`Go to banner ${i + 1}`}
                className={`h-1.5 transition-all ${
                  i === index ? "w-7 bg-white" : "w-3 bg-white/50 hover:bg-white"
                }`}
              />
            ))}
          </div>
        )}

        <span
          ref={progressRef}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left bg-orange-500"
        />
      </div>
    </section>
  );
}
