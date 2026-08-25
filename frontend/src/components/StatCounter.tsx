"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";

export default function StatCounter({
  value,
  suffix = "",
  label,
}: {
  value: number;
  suffix?: string;
  label: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      ensureGsap();
      const wrap = wrapRef.current;
      const num = numRef.current;
      if (!wrap || !num) return;

      if (prefersReducedMotion()) {
        num.textContent = `${value}${suffix}`;
        return;
      }

      const state = { n: 0 };
      gsap.to(state, {
        n: value,
        duration: 1.4,
        ease: "power2.out",
        onUpdate: () => {
          num.textContent = `${Math.round(state.n)}${suffix}`;
        },
        scrollTrigger: {
          trigger: wrap,
          start: "top 80%",
          once: true,
        },
      });
    },
    { scope: wrapRef, dependencies: [value, suffix] }
  );

  return (
    <div ref={wrapRef} className="text-center md:text-left">
      <p className="font-display text-3xl font-semibold tracking-tight text-neutral-950 md:text-4xl">
        <span ref={numRef}>0{suffix}</span>
      </p>
      <p className="mt-1 text-sm text-neutral-500">{label}</p>
    </div>
  );
}
