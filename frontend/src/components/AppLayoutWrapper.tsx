"use client";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingContact from "@/components/FloatingContact";
import ScrollRefresh from "@/components/motion/ScrollRefresh";
import ChristmasExperience from "@/components/christmas/ChristmasExperience";
import SnowAccumulation from "@/components/christmas/SnowAccumulation";
import { useAppMode } from "@/hooks/useAppMode";
import { usePathname } from "next/navigation";

export default function AppLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const isApp = useAppMode();
  const pathname = usePathname() || "";
  const isDashboard =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/teacher") ||
    pathname.startsWith("/student");

  const showPublicChrome = !isApp && !isDashboard;

  return (
    <>
      <ChristmasExperience enabled={!isApp} showOverlay={showPublicChrome} />
      {showPublicChrome && <ScrollRefresh />}
      {showPublicChrome && <Navbar />}
      <div
        className={
          showPublicChrome
            ? "citn-public-shell"
            : isDashboard
            ? "citn-portal-shell"
            : undefined
        }
      >
        {children}
      </div>
      {showPublicChrome && <SnowAccumulation />}
      {showPublicChrome && <Footer />}
      {showPublicChrome && <FloatingContact />}
    </>
  );
}
