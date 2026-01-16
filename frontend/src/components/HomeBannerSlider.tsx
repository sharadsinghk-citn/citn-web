"use client";

import Image from "next/image";
import { useEffect, useState, useRef } from "react";

const banners = [
  "/HomeBanner/11.png",
  "/HomeBanner/222.png",
  "/HomeBanner/333.png",
  "/HomeBanner/1.png"
];

export default function HomeBannerSlider() {
  const [index, setIndex] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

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
  }, []);

  const prevSlide = () =>
    setIndex((prev) => (prev - 1 + banners.length) % banners.length);

  const nextSlide = () =>
    setIndex((prev) => (prev + 1) % banners.length);

  return (
    <section className="relative w-full overflow-hidden pt-[70px] hidden md:block">
      <div
        className="mx-auto overflow-hidden w-full relative group bg-black"
        onMouseEnter={stopAutoSlide}
        onMouseLeave={startAutoSlide}
      >
        <div
  className="transition-transform duration-1000 flex ease-in-out"
  style={{
    transform: `translateX(-${index * 100}%)`,
    width:"100%",
  }}
>
  {banners.map((banner, i) => (
    <div
      key={i}
      className="shrink-0 w-full relative"
      style={{ aspectRatio: "2880 / 544" }}
    >
      <Image
        src={banner}
        alt={`Banner ${i + 1}`}
        fill
        className="object-cover"
        priority={i === 0}
        loading="eager"
      />
    </div>
  ))}
</div>

        {/* Left Arrow */}
        <div
          onClick={prevSlide}
          className="h-full absolute duration-500 opacity-0 transition-opacity group-hover:opacity-100 left-0 flex flex-col items-center justify-center p-8 bg-gradient-to-r from-black/30 top-0 cursor-pointer"
        >
          <span className="text-white text-4xl">‹</span>
        </div>

        {/* Right Arrow */}
        <div
          onClick={nextSlide}
          className="h-full absolute duration-500 opacity-0 transition-opacity group-hover:opacity-100 right-0 flex flex-col items-center justify-center p-8 bg-gradient-to-r to-black/30 top-0 cursor-pointer"
        >
          <span className="text-white text-4xl">›</span>
        </div>

        {/* Dots Navigation */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
          {banners.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className={`h-2 rounded-full transition-all ${
                i === index
                  ? "bg-white w-6"
                  : "bg-white/50 w-2 hover:bg-white"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
