"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";

export default function Stagger({
  children,
  className,
  delay = 0,
  y = 28,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const revealedRef = useRef(false);

  useGSAP(
    () => {
      ensureGsap();
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const items = el.querySelectorAll<HTMLElement>(":scope > *");
      if (!items.length) return;
      revealedRef.current = false;

      gsap.fromTo(
        items,
        { y, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          delay,
          stagger: 0.09,
          ease: "power3.out",
          onStart: () => {
            revealedRef.current = true;
          },
          scrollTrigger: {
            trigger: el,
            start: "top 90%",
            once: true,
          },
        }
      );
    },
    { scope: ref, dependencies: [delay, y] }
  );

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
        const items = el.querySelectorAll<HTMLElement>(":scope > *");
        if (!items.length) return;
        revealedRef.current = true;
        gsap.to(items, {
          y: 0,
          opacity: 1,
          duration: 0.65,
          delay,
          stagger: 0.08,
          ease: "power3.out",
          overwrite: "auto",
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -5% 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
