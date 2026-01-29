"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import TeacherSidebar from "@/components/teacher/TeacherSidebar";
import TeacherMobileNavbar from "@/components/teacher/TeacherMobileNavbar";
import TeacherMobileDrawer from "@/components/teacher/TeacherMobileDrawer";
import { Menu } from "lucide-react";

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { token, user, loading, logout } = useAuth();
  const router = useRouter();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!token) router.replace("/login");
      else if (user?.role !== "teacher") router.replace("/");
    }
  }, [token, user, loading, router]);

  if (loading || !token || !user || user.role !== "teacher") return null;

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navbar */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-white border-b z-30">
        <div className="h-full px-4 flex items-center justify-between">

          {/* Left */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsDrawerOpen(true)}
              className="lg:hidden p-2 hover:bg-gray-100 rounded-lg"
            >
              <Menu size={20} />
            </button>

            <h1 className="font-semibold text-gray-900">
              Teacher Portal
            </h1>
          </div>

          {/* Right - Welcome + Logout */}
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

      {/* Drawer */}
      <TeacherMobileDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />

      <TeacherSidebar />
      <TeacherMobileNavbar onOpenMenu={() => setIsDrawerOpen(true)} />

      {/* Main Content */}
      <main className="pt-16 lg:pl-64 pb-16">
        <div className="p-4 lg:p-6 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
