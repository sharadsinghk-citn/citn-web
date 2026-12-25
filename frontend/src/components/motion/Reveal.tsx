"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  clip?: boolean;
};

export default function Reveal({
  children,
  className,
  delay = 0,
  y = 36,
  clip = false,
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const revealedRef = useRef(false);

  useGSAP(
    () => {
      ensureGsap();
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      revealedRef.current = false;

      const from: gsap.TweenVars = clip
        ? { clipPath: "inset(12% 0 0 0)", y, opacity: 0 }
        : { y, opacity: 0 };
      const to: gsap.TweenVars = {
        ...(clip ? { clipPath: "inset(0% 0 0 0)" } : {}),
        y: 0,
        opacity: 1,
        duration: 0.85,
        delay,
        ease: "power3.out",
        onStart: () => {
          revealedRef.current = true;
        },
        scrollTrigger: {
          trigger: el,
          start: "top 92%",
          once: true,
        },
      };

      gsap.fromTo(el, from, to);
    },
    { scope: ref, dependencies: [delay, y, clip] }
  );

  // Fallback IntersectionObserver: if dynamic sections above shrink/expand
  // after mount before ScrollTrigger recalculates, guarantee the element
  // still reveals smoothly as soon as it enters the viewport.
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        if (revealedRef.current) return;
        revealedRef.current = true;
        gsap.to(el, {
          ...(clip ? { clipPath: "inset(0% 0 0 0)" } : {}),
          y: 0,
          opacity: 1,
          duration: 0.75,
          delay,
          ease: "power3.out",
          overwrite: "auto",
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -5% 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [clip, delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
