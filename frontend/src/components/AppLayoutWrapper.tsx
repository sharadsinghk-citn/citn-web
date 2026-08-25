"use client";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FloatingContact from "@/components/FloatingContact";
import ScrollRefresh from "@/components/motion/ScrollRefresh";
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
      {showPublicChrome && <ScrollRefresh />}
      {showPublicChrome && <Navbar />}
      {children}
      {showPublicChrome && <Footer />}
      {showPublicChrome && <FloatingContact />}
    </>
  );
}
