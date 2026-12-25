"use client";

import Image from "next/image";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

/**
 * Photorealistic panoramic winter snowdrift scene (glowing iron lantern, gift boxes,
 * fluffy layered snowbanks, snowman, and lit Christmas tree) sitting seamlessly
 * above the Footer with `pointer-events: none`.
 */
export default function SnowAccumulation() {
  if (!isDecorationsActive()) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative -mb-px w-full overflow-hidden bg-transparent pt-2 select-none"
    >
      <div className="mx-auto w-full max-w-[1600px]">
        <Image
          src="/christmas/decorations/footer-snow-scene.png"
          alt=""
          width={2172}
          height={521}
          sizes="100vw"
          className="block h-auto w-full object-contain object-bottom"
        />
      </div>
    </div>
  );
}
