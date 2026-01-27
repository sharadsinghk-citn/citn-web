"use client";

import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useAppMode } from "@/hooks/useAppMode";

export default function AppLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const isApp = useAppMode();

  return (
    <>
      {/* Hide Navbar/Footer in App */}
      {!isApp && <Navbar />}

      {children}

      {!isApp && <Footer />}
    </>
  );
}
