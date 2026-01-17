"use client";

import Image from "next/image";
import { useEffect, useState, useRef } from "react";

const desktopBanners = [
  "/HomeBanner/11.png",
  "/HomeBanner/222.png",
  "/HomeBanner/333.png",
  "/HomeBanner/1.png"
];

const mobileBanners = [
  "/HomeBanner/mob11.png",
  "/HomeBanner/mob2.png",
  "/HomeBanner/mob3.png"
];

export default function HomeBannerSlider() {
  const [index, setIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const banners = isMobile ? mobileBanners : desktopBanners;

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const startAutoSlide = () => {
    intervalRef.current = setInterval(() => {
      setIndex((prev) => (prev + 1) % banners.length);
    }, 3200);
  };

  const stopAutoSlide = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  useEffect(() => {
    startAutoSlide();
    return stopAutoSlide;
  }, [banners.length]);

  const prevSlide = () =>
    setIndex((prev) => (prev - 1 + banners.length) % banners.length);

  const nextSlide = () =>
    setIndex((prev) => (prev + 1) % banners.length);

  return (
    <section className="relative w-full overflow-hidden pt-[70px] md:pt-[70px]">
      <div
        className="mx-auto overflow-hidden w-full relative group"
        onMouseEnter={stopAutoSlide}
        onMouseLeave={startAutoSlide}
      >
        <div
          className="transition-transform duration-1000 flex ease-in-out"
          style={{
            transform: `translateX(-${index * 100}%)`,
            width: "100%",
          }}
        >
          {banners.map((banner, i) => (
            <div
              key={i}
              className="
                shrink-0 w-full relative
                aspect-[2.25/1]        /* 1440:640 for mobile */
                md:aspect-[2880/544]   /* original desktop ratio */
              "
            >
              <Image
                src={banner}
                alt={`Banner ${i + 1}`}
                fill
                className="object-cover"
                priority={i === 0}
                sizes="(max-width: 768px) 100vw, 1920px"
              />
            </div>
          ))}
        </div>

        {/* Arrows only for desktop */}
        {!isMobile && (
          <>
            <div
              onClick={prevSlide}
              className="h-full absolute duration-500 opacity-0 transition-opacity group-hover:opacity-100 left-0 flex flex-col items-center justify-center p-4 md:p-8 bg-gradient-to-r from-black/30 top-0 cursor-pointer"
            >
              <span className="text-white text-2xl md:text-4xl">‹</span>
            </div>

            <div
              onClick={nextSlide}
              className="h-full absolute duration-500 opacity-0 transition-opacity group-hover:opacity-100 right-0 flex flex-col items-center justify-center p-4 md:p-8 bg-gradient-to-r to-black/30 top-0 cursor-pointer"
            >
              <span className="text-white text-2xl md:text-4xl">›</span>
            </div>
          </>
        )}

        {/* Dots Navigation */}
        {banners.length > 1 && (
          <div className="absolute bottom-2 md:bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
            {banners.map((_, i) => (
              <button
                key={i}
                onClick={() => setIndex(i)}
                className={`h-1 md:h-2 rounded-full transition-all ${
                  i === index
                    ? "bg-white w-4 md:w-6"
                    : "bg-white/50 w-1 md:w-2 hover:bg-white"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
