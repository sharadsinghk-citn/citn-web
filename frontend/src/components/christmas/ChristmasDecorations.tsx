"use client";

import Image from "next/image";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

/**
 * Photorealistic pine-branch & ornament corner garlands + frosted snow icicle trim
 * for the fixed Navbar. Positioned cleanly at the extreme viewport edges so the
 * CITN logo and "Get Free Counselling" button never collide with them.
 */
export function NavbarChristmasTrim() {
  if (!isDecorationsActive()) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-0 overflow-visible select-none"
    >
      {/* Subtle frosted snow icicle trim along bottom of navbar */}
      <div className="absolute inset-x-0 top-[71px] h-[12px] overflow-hidden">
        <svg
          viewBox="0 0 1440 24"
          preserveAspectRatio="none"
          className="h-full w-full drop-shadow-[0_2px_3px_rgba(15,23,42,0.08)]"
        >
          <defs>
            <linearGradient id="citnNavSnowGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="70%" stopColor="#F1F6FC" />
              <stop offset="100%" stopColor="#DCE7F5" />
            </linearGradient>
          </defs>
          <path
            d="M0,0 L1440,0 L1440,6 Q1395,14 1350,7 Q1310,3 1275,15 Q1258,21 1244,8 Q1190,4 1135,12 Q1080,17 1030,6 Q985,3 952,16 Q938,20 924,7 Q865,4 805,12 Q745,16 690,6 Q648,3 620,17 Q606,22 592,8 Q535,3 475,11 Q420,16 365,6 Q320,3 288,15 Q272,20 258,7 Q195,4 135,12 Q75,16 28,7 L0,8 Z"
            fill="url(#citnNavSnowGrad)"
          />
        </svg>
      </div>

      {/* Top-left photorealistic snow-dusted pine branch & ornaments */}
      <div className="hidden md:block absolute -left-2 -top-1 z-20 w-24 lg:w-28 xl:w-32">
        <Image
          src="/christmas/decorations/navbar-pine-corner.png"
          alt=""
          width={180}
          height={138}
          className="h-auto w-full object-contain drop-shadow-[0_4px_8px_rgba(15,23,42,0.18)]"
          priority
        />
      </div>

      {/* Top-right photorealistic snow-dusted pine branch & ornaments (mirrored) */}
      <div className="hidden md:block absolute -right-2 -top-1 z-20 w-24 lg:w-28 xl:w-32">
        <Image
          src="/christmas/decorations/navbar-pine-corner.png"
          alt=""
          width={180}
          height={138}
          className="h-auto w-full -scale-x-100 object-contain drop-shadow-[0_4px_8px_rgba(15,23,42,0.18)]"
          priority
        />
      </div>
    </div>
  );
}

/**
 * Closed-cuff front-view plush Santa hat worn snugly on the top-right corner
 * of the "Get Free Counselling" button — no hollow back opening visible.
 */
export function NavbarSantaHatAccent() {
  if (!isDecorationsActive()) return null;

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -right-3.5 -top-4 z-20 h-8 w-12 select-none drop-shadow-[0_3px_4px_rgba(0,0,0,0.22)]"
    >
      <Image
        src="/christmas/decorations/button-santa-hat.png"
        alt=""
        width={64}
        height={40}
        className="h-full w-full rotate-[20deg] object-contain"
      />
    </span>
  );
}

/**
 * Ambient subtle Christmas shooting stars in background space.
 */
export default function ChristmasDecorations() {
  if (!isDecorationsActive()) return null;

  return (
    <div
      aria-hidden="true"
      className="citn-ambient-decor pointer-events-none fixed inset-0 z-[35] overflow-hidden select-none"
    >
      <span className="citn-falling-star citn-falling-star-1" />
      <span className="citn-falling-star citn-falling-star-2" />
    </div>
  );
}
