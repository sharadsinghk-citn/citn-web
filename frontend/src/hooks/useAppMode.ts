"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

export function useAppMode() {
  const searchParams = useSearchParams();

  const [isApp, setIsApp] = useState(false);

  useEffect(() => {
    const urlApp = searchParams.get("app");

    // If coming from app first time
    if (urlApp === "true") {
      localStorage.setItem("citn_app_mode", "true");
      setIsApp(true);
      return;
    }

    // Otherwise check storage
    const saved = localStorage.getItem("citn_app_mode");

    if (saved === "true") {
      setIsApp(true);
    }
  }, [searchParams]);

  return isApp;
}
