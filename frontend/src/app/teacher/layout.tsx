"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import TeacherSidebar from "@/components/teacher/TeacherSidebar";
import TeacherMobileNavbar from "@/components/teacher/TeacherMobileNavbar";
import TeacherMobileDrawer from "@/components/teacher/TeacherMobileDrawer";
import {
  DashboardChristmasHeaderTrim,
  DashboardSantaHatBadge,
} from "@/components/christmas/DashboardChristmasHeader";
import { isDecorationsActive } from "@/components/christmas/christmas-config";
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

  const xmas = isDecorationsActive();

  return (
    <div className={`min-h-screen ${xmas ? "bg-[#F8FAFC]" : "bg-cream"}`}>
      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-border bg-white/95 backdrop-blur-xl">
        <DashboardChristmasHeaderTrim />
        <div
          className={`relative z-10 flex h-full items-center justify-between px-4 ${
            xmas ? "md:pr-20" : ""
          }`}
        >
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsDrawerOpen(true)}
              className="rounded-xl p-2 hover:bg-rose-50 hover:text-[#C8102E] lg:hidden"
            >
              <Menu size={20} />
            </button>
            <Link href="/teacher/dashboard" className="flex items-center gap-2.5">
              <Image src="/logo2.png" alt="CITN" width={32} height={32} />
              <div className="leading-tight">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-ink">Teacher Portal</p>
                  {xmas && (
                    <span className="hidden rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#C8102E] sm:inline-flex">
                      Holiday Edition
                    </span>
                  )}
                </div>
                <p className="hidden text-[11px] text-stone-500 sm:block">
                  Courses, attendance & marks
                </p>
              </div>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-ink">{user.UserName}</p>
              <p
                className={`text-[11px] capitalize ${
                  xmas ? "font-medium text-[#C8102E]" : "text-stone-500"
                }`}
              >
                {user.role}
              </p>
            </div>
            <div className="relative">
              <DashboardSantaHatBadge />
              <button
                onClick={handleLogout}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition ${
                  xmas
                    ? "border-[#C8102E] bg-[#C8102E] text-white shadow-sm hover:bg-[#8F1025]"
                    : "border-border text-stone-700 hover:bg-stone-50"
                }`}
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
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
