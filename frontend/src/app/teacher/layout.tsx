"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import TeacherSidebar from "@/components/teacher/TeacherSidebar";
import TeacherMobileNavbar from "@/components/teacher/TeacherMobileNavbar";
import TeacherMobileDrawer from "@/components/teacher/TeacherMobileDrawer";
import { LogOut, Menu } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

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
      else if (user?.role !== "teacher" && user?.role !== "admin") router.replace("/");
    }
  }, [token, user, loading, router]);

  if (loading || !token || !user || (user.role !== "teacher" && user.role !== "admin")) return null;

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-cream">
      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-border bg-white/90 backdrop-blur-xl">
        <div className="flex h-full items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsDrawerOpen(true)}
              className="rounded-xl p-2 hover:bg-stone-100 lg:hidden"
            >
              <Menu size={20} />
            </button>
            <Link href="/teacher/dashboard" className="flex items-center gap-2.5">
              <Image src="/logo2.png" alt="CITN" width={32} height={32} />
              <div className="leading-tight">
                <p className="text-sm font-bold text-ink">Teacher Portal</p>
                <p className="hidden text-[11px] text-stone-500 sm:block">
                  Courses, attendance & marks
                </p>
              </div>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-ink">{user.UserName}</p>
              <p className="text-[11px] capitalize text-stone-500">{user.role}</p>
            </div>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Logout</span>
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

      <main className="pb-16 pt-16 lg:pl-64">
        <div className="mx-auto max-w-7xl p-4 lg:p-6">{children}</div>
      </main>
    </div>
  );
}
