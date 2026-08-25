"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ensureGsap, ScrollTrigger } from "@/lib/gsapClient";

export default function ScrollRefresh() {
  const pathname = usePathname();

  useEffect(() => {
    ensureGsap();
    const id = window.setTimeout(() => ScrollTrigger.refresh(), 180);
    return () => window.clearTimeout(id);
  }, [pathname]);

  return null;
}
