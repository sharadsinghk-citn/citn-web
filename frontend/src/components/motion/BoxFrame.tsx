"use client";

import { useRef, type ReactNode } from "react";
import { useGSAP } from "@gsap/react";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";

export default function BoxFrame({
  children,
  className = "",
  pad = "p-8 md:p-10",
}: {
  children: ReactNode;
  className?: string;
  pad?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      ensureGsap();
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const corners = el.querySelectorAll(".box-corner");
      gsap.fromTo(
        corners,
        { scale: 0, opacity: 0 },
        {
          scale: 1,
          opacity: 1,
          duration: 0.55,
          stagger: 0.06,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
        }
      );
    },
    { scope: ref }
  );

  return (
    <div ref={ref} className={`box-frame ${pad} ${className}`}>
      <span className="box-corner box-corner-tl" />
      <span className="box-corner box-corner-tr" />
      <span className="box-corner box-corner-bl" />
      <span className="box-corner box-corner-br" />
      {children}
    </div>
  );
}
