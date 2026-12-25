"use client";

import Image from "next/image";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

/**
 * Subtle Christmas header trim + corner pine branches for Admin, Teacher, and Student
 * portal topbars (`h-16` / `64px`). Purely decorative (`pointer-events-none`, `aria-hidden`).
 */
export function DashboardChristmasHeaderTrim() {
  if (!isDecorationsActive()) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 overflow-visible select-none"
    >
      {/* Crimson & gold top accent hairline */}
      <div className="h-[2.5px] w-full bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />

      {/* Subtle frosted snow edge under the 64px portal header */}
      <div className="absolute inset-x-0 top-[63px] h-[9px] overflow-hidden">
        <svg
          viewBox="0 0 1440 20"
          preserveAspectRatio="none"
          className="h-full w-full drop-shadow-[0_2px_3px_rgba(15,23,42,0.06)]"
        >
          <path
            d="M0,0 L1440,0 L1440,5 Q1385,12 1330,6 Q1275,2 1220,12 Q1165,16 1110,6 Q1050,2 990,11 Q930,15 870,6 Q810,2 750,12 Q690,16 630,6 Q570,2 510,11 Q450,15 390,6 Q330,2 270,12 Q210,16 150,6 Q90,2 30,10 L0,7 Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {/* Compact top-right snow-dusted pine & ornament accent */}
      <div className="hidden md:block absolute -right-1.5 -top-0.5 z-10 w-20 opacity-95">
        <Image
          src="/christmas/decorations/navbar-pine-corner.png"
          alt=""
          width={140}
          height={107}
          className="h-auto w-full -scale-x-100 object-contain drop-shadow-[0_3px_6px_rgba(15,23,42,0.14)]"
        />
      </div>
    </div>
  );
}

/**
 * Compact Santa cap perched on the Logout / CTA button in portal headers.
 */
export function DashboardSantaHatBadge() {
  if (!isDecorationsActive()) return null;

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -right-2.5 -top-3.5 z-20 h-6 w-9 select-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]"
    >
      <Image
        src="/christmas/decorations/button-santa-hat.png"
        alt=""
        width={48}
        height={30}
        className="h-full w-full rotate-[18deg] object-contain"
      />
    </span>
  );
}
