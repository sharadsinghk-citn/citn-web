"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu } from "lucide-react";

import Sidebar from "@/components/admin/Sidebar";
import MobileDrawer from "@/components/admin/MobileDrawer";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { token, user, loading, logout } = useAuth();
  const router = useRouter();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  /* ===============================
      Auth + Role Protection
  =============================== */
  useEffect(() => {
    if (!loading) {
      if (!token) router.replace("/login");
      else if (user?.role !== "admin") router.replace("/");
    }
  }, [token, user, loading, router]);

  /* ===============================
      Prevent UI Flash
  =============================== */
  if (loading || !token || !user || user.role !== "admin") return null;

  /* ===============================
      Logout Handler
  =============================== */
  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ===============================
          Top Navbar
      =============================== */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-white border-b z-30">
        <div className="h-full px-4 flex items-center justify-between">

          {/* Left */}
          <div className="flex items-center gap-3">

            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsDrawerOpen(true)}
              className="lg:hidden p-2 hover:bg-gray-100 rounded-lg"
            >
              <Menu size={20} />
            </button>

            <h1 className="font-semibold text-gray-900">
              Admin Panel
            </h1>

          </div>

          {/* Right */}
          <div className="flex items-center gap-4">

            <span className="text-sm font-medium text-gray-800">
              Welcome, {user.UserName}
            </span>

            <button
              onClick={handleLogout}
              className="px-4 py-2 text-sm rounded-lg bg-red-500 text-white hover:bg-red-600 transition"
            >
              Logout
            </button>

          </div>

        </div>
      </header>


      {/* ===============================
          Desktop Sidebar
      =============================== */}
      <div className="hidden lg:block fixed top-16 left-0 h-[calc(100vh-4rem)] w-64 bg-white border-r z-20">
        <Sidebar />
      </div>


      {/* ===============================
          Mobile Drawer
      =============================== */}
      <MobileDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />


      {/* ===============================
          Main Content
      =============================== */}
      <main className="pt-16 lg:pl-64 min-h-screen">

        <div className="p-4 sm:p-6">
          {children}
        </div>

      </main>

    </div>
  );
}
