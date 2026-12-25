"use client";

import { useEffect } from "react";
import ChristmasSnowfall from "@/components/christmas/ChristmasSnowfall";
import ChristmasDecorations from "@/components/christmas/ChristmasDecorations";
import {
  isChristmasActive,
  isDecorationsActive,
} from "@/components/christmas/christmas-config";

/**
 * Global client orchestrator for the CITN Christmas seasonal experience.
 * Sets `data-citn-christmas="true"` on `<html>` across both public pages and
 * portals/dashboards when Christmas mode is active, while keeping floating
 * snowfall & ambient screen overlays strictly on public pages (`showOverlay`).
 */
export default function ChristmasExperience({
  enabled = true,
  showOverlay = enabled,
}: {
  enabled?: boolean;
  showOverlay?: boolean;
}) {
  const active = enabled && isChristmasActive();
  const themeActive = active && isDecorationsActive();

  useEffect(() => {
    const root = document.documentElement;
    if (themeActive) {
      root.setAttribute("data-citn-christmas", "true");
    } else {
      root.removeAttribute("data-citn-christmas");
    }
    return () => {
      root.removeAttribute("data-citn-christmas");
    };
  }, [themeActive]);

  if (!active || !showOverlay) return null;

  return (
    <>
      <ChristmasSnowfall />
      <ChristmasDecorations />
    </>
  );
}
