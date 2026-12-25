"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LogOut } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  DashboardChristmasHeaderTrim,
  DashboardSantaHatBadge,
} from "@/components/christmas/DashboardChristmasHeader";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { token, user, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!token) router.replace("/login");
      else if (user?.role !== "student") router.replace("/");
    }
  }, [token, user, loading, router]);

  if (loading || !token || !user || user.role !== "student") return null;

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
          <Link href="/student/dashboard" className="flex items-center gap-2.5">
            <Image src="/logo2.png" alt="CITN" width={32} height={32} />
            <div className="leading-tight">
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-ink">Student Portal</p>
                {xmas && (
                  <span className="hidden rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#C8102E] sm:inline-flex">
                    Holiday Edition
                  </span>
                )}
              </div>
              <p className="hidden text-[11px] text-stone-500 sm:block">
                Courses, fees & results
              </p>
            </div>
          </Link>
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

      <main className="min-h-screen pt-16">{children}</main>
    </div>
  );
}
