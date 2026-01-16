"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Sidebar from "@/components/admin/Sidebar";
import MobileNavbar from "@/components/admin/MobileNavbar";
import MobileDrawer from "@/components/admin/MobileDrawer";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { token, user } = useAuth();
  const router = useRouter();
  const [isMobile, setIsMobile] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!token) router.replace("/login");
    if (user && user.role !== "admin") router.replace("/");
  }, [token, user, router]);

  // Check for mobile screen size
  useEffect(() => {
    const checkIfMobile = () => {
      setIsMobile(window.innerWidth < 1024); // lg breakpoint
    };

    checkIfMobile();
    window.addEventListener("resize", checkIfMobile);
    return () => window.removeEventListener("resize", checkIfMobile);
  }, []);

  if (!token || !user || user.role !== "admin") return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>
      
      {/* Mobile Navbar */}
      <div className="lg:hidden">
        <MobileNavbar onOpenMenu={() => setDrawerOpen(true)} />
      </div>

      {/* Mobile Drawer */}
      <MobileDrawer isOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />

      {/* Main Content */}
      <main 
  className="transition-all duration-300 lg:ml-64 pb-16 lg:pb-0 pt-20 lg:pt-20"
 >
        <div className="p-4 sm:p-6">{children}</div>
      </main>
    </div>
  );
}