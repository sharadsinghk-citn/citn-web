"use client";

import { useRef } from "react";
import { MessageCircle } from "lucide-react";
import { useGSAP } from "@gsap/react";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";

export default function FloatingContact() {
  const ref = useRef<HTMLAnchorElement>(null);

  useGSAP(
    () => {
      ensureGsap();
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      gsap.fromTo(
        el,
        { y: 24, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, delay: 0.6, ease: "power3.out" }
      );
      gsap.to(el, {
        y: -6,
        duration: 1.6,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        delay: 1.2,
      });
    },
    { scope: ref }
  );

  return (
    <a
      ref={ref}
      href="https://wa.me/919911011767"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-4 z-40 flex h-12 w-12 items-center justify-center bg-[#25D366] text-white shadow-[6px_6px_0_0_#14532d] sm:bottom-8 sm:right-6"
    >
      <MessageCircle size={20} />
    </a>
  );
}
