"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LogOut } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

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

  return (
    <div className="min-h-screen bg-cream">
      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-border bg-white/90 backdrop-blur-xl">
        <div className="flex h-full items-center justify-between px-4">
          <Link href="/student/dashboard" className="flex items-center gap-2.5">
            <Image src="/logo2.png" alt="CITN" width={32} height={32} />
            <div className="leading-tight">
              <p className="text-sm font-bold text-ink">Student Portal</p>
              <p className="hidden text-[11px] text-stone-500 sm:block">
                Courses, fees & results
              </p>
            </div>
          </Link>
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

      <main className="min-h-screen pt-16">{children}</main>
    </div>
  );
}
