"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ensureGsap, ScrollTrigger } from "@/lib/gsapClient";

export default function ScrollRefresh() {
  const pathname = usePathname();

  useEffect(() => {
    ensureGsap();
    const id1 = window.setTimeout(() => ScrollTrigger.refresh(), 180);
    const id2 = window.setTimeout(() => ScrollTrigger.refresh(), 900);

    // Automatically refresh ScrollTrigger positions whenever async sections
    // (courses, videos, social feed, promo banners, images) change document height.
    let raf = 0;
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (raf) window.cancelAnimationFrame(raf);
            raf = window.requestAnimationFrame(() => {
              ScrollTrigger.refresh();
            });
          })
        : null;

    if (observer && document.body) {
      observer.observe(document.body);
    }

    return () => {
      window.clearTimeout(id1);
      window.clearTimeout(id2);
      if (raf) window.cancelAnimationFrame(raf);
      observer?.disconnect();
    };
  }, [pathname]);

  return null;
}
