"use client";

import Image from "next/image";
import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";
import HomeBannerSlider from "@/components/HomeBannerSlider";
import { isChristmasBannersActive } from "@/components/christmas/christmas-config";

export default function ChristmasBannerCarousel() {
  const rootRef = useRef<HTMLElement>(null);
  const christmasEnabled = isChristmasBannersActive();

  useGSAP(
    () => {
      if (!christmasEnabled) return;
      ensureGsap();
      const root = rootRef.current;
      if (!root || prefersReducedMotion()) return;
      gsap.fromTo(
        root,
        { opacity: 0.72 },
        { opacity: 1, duration: 0.7, ease: "power2.out" }
      );
    },
    { scope: rootRef, dependencies: [christmasEnabled] }
  );

  if (!christmasEnabled) {
    return <HomeBannerSlider />;
  }

  return (
    <section
      ref={rootRef}
      aria-label="CITN Merry Christmas and Happy New Year Banner"
      className="relative w-full overflow-hidden pt-[72px]"
    >
      <div className="relative mx-auto aspect-[2172/426] w-full overflow-hidden bg-[#7A0B1E]">
        <Image
          src="/christmas/banners/christmas-hero-1.png"
          alt="CITN Institute – Merry Christmas & Happy New Year – Make Your Career Shine in the New Year"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      </div>
    </section>
  );
}
