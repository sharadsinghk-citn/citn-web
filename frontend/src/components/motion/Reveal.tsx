"use client";

import { useRef, type ReactNode } from "react";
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

  useGSAP(
    () => {
      ensureGsap();
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;

      const from: gsap.TweenVars = clip
        ? { clipPath: "inset(12% 0 0 0)", y, opacity: 0 }
        : { y, opacity: 0 };
      const to: gsap.TweenVars = {
        clipPath: "inset(0% 0 0 0)",
        y: 0,
        opacity: 1,
        duration: 0.85,
        delay,
        ease: "power3.out",
        scrollTrigger: {
          trigger: el,
          start: "top 88%",
          once: true,
        },
      };

      gsap.fromTo(el, from, to);
    },
    { scope: ref, dependencies: [delay, y, clip] }
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
