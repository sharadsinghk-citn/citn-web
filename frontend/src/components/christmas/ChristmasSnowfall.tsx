"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  CHRISTMAS_CONFIG,
  isSnowfallActive,
} from "@/components/christmas/christmas-config";

const Snowfall = dynamic(() => import("react-snowfall"), {
  ssr: false,
});

const emptySubscribe = () => () => {};

function getViewportFlakeCount(width: number): number {
  if (width < 768) return CHRISTMAS_CONFIG.SNOWFLAKE_COUNT_MOBILE;
  if (width < 1024) return CHRISTMAS_CONFIG.SNOWFLAKE_COUNT_TABLET;
  return CHRISTMAS_CONFIG.SNOWFLAKE_COUNT_DESKTOP;
}

function createSnowflakeSprites(): CanvasImageSource[] {
  if (typeof document === "undefined") return [];

  const makeDot = (size: number, rimAlpha: number) => {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    if (!ctx) return c;
    const r = size / 2;
    const grad = ctx.createRadialGradient(r, r, r * 0.1, r, r, r);
    grad.addColorStop(0, "rgba(255, 255, 255, 0.98)");
    grad.addColorStop(0.55, "rgba(241, 247, 255, 0.88)");
    grad.addColorStop(0.82, `rgba(186, 210, 238, ${rimAlpha})`);
    grad.addColorStop(1, "rgba(186, 210, 238, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(r, r, r, 0, Math.PI * 2);
    ctx.fill();
    return c;
  };

  const makeCrystal = (size: number) => {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    if (!ctx) return c;
    const cx = size / 2;
    const cy = size / 2;
    const arm = size * 0.4;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.shadowColor = "rgba(148, 179, 218, 0.65)";
    ctx.shadowBlur = 2.5;
    ctx.lineWidth = Math.max(1.3, size * 0.075);
    ctx.lineCap = "round";

    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -arm);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, -arm * 0.58);
      ctx.lineTo(-arm * 0.24, -arm * 0.78);
      ctx.moveTo(0, -arm * 0.58);
      ctx.lineTo(arm * 0.24, -arm * 0.78);
      ctx.stroke();
    }
    ctx.restore();
    return c;
  };

  return [makeDot(16, 0.42), makeDot(22, 0.35), makeCrystal(24)];
}

export default function ChristmasSnowfall() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );

  const [snowflakeCount, setSnowflakeCount] = useState<number>(() =>
    typeof window !== "undefined"
      ? getViewportFlakeCount(window.innerWidth)
      : CHRISTMAS_CONFIG.SNOWFLAKE_COUNT_DESKTOP
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = (e: MediaQueryListEvent) =>
      setReducedMotion(e.matches);
    mq.addEventListener("change", onMotionChange);

    const onResize = () => {
      setSnowflakeCount(getViewportFlakeCount(window.innerWidth));
    };
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      mq.removeEventListener("change", onMotionChange);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  const sprites = useMemo(() => {
    if (!isClient) return undefined;
    return createSnowflakeSprites();
  }, [isClient]);

  if (!isSnowfallActive() || !isClient || reducedMotion) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="citn-snowfall-layer pointer-events-none fixed inset-0 z-[65] overflow-hidden select-none"
    >
      <Snowfall
        snowflakeCount={snowflakeCount}
        images={sprites}
        radius={[3.5, 11.5]}
        speed={[0.55, 1.85]}
        wind={[-0.45, 1.15]}
        rotationSpeed={[-0.6, 0.6]}
        opacity={[0.45, 0.92]}
        changeFrequency={240}
        style={{
          position: "fixed",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
