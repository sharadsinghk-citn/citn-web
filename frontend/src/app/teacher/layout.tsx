"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import TeacherSidebar from "@/components/teacher/TeacherSidebar";
import TeacherMobileNavbar from "@/components/teacher/TeacherMobileNavbar";
import TeacherMobileDrawer from "@/components/teacher/TeacherMobileDrawer";
import { Menu, Bell, Search, User } from "lucide-react";
import Footer from "@/components/Footer";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const { token, user, loading } = useAuth();
  const router = useRouter();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!token) router.replace("/login");
      else if (user?.role !== "teacher") router.replace("/");
    }
  }, [token, user, loading, router]);

  if (loading || !token || !user || user.role !== "teacher") return null;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top Navbar */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-white border-b z-30">
        <div className="h-full px-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsDrawerOpen(true)}
              className="lg:hidden p-2 hover:bg-gray-100 rounded-lg"
            >
              <Menu size={20} />
            </button>
            <h1 className="font-semibold">Teacher Portal</h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                className="pl-9 pr-4 py-2 border rounded-lg text-sm w-64"
                placeholder="Search..."
              />
            </div>

            <button className="p-2 hover:bg-gray-100 rounded-lg">
              <Bell size={20} />
            </button>

            <button className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded-lg">
              <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center">
                <User size={16} className="text-blue-600" />
              </div>
              <span className="hidden sm:inline text-sm">Profile</span>
            </button>
          </div>
        </div>
      </header>

      <TeacherMobileDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />

      <TeacherSidebar />
      <TeacherMobileNavbar onOpenMenu={() => setIsDrawerOpen(true)} />

      <main className="pt-16 lg:pl-64 pb-16">
        <div className="p-4 lg:p-6 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    
    </div>
  );
}
