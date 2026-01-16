"use client";

import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, Bell, Search, User } from "lucide-react";

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { token, user, loading } = useAuth();
  const router = useRouter();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    if (!loading) {
      if (!token) router.replace("/login");
      else if (user?.role !== "student") router.replace("/");
    }
  }, [token, user, loading, router]);

  if (loading || !token || !user || user.role !== "student") return null;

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
            <h1 className="font-semibold text-gray-900">Student Portal</h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="text"
                placeholder="Search..."
                className="pl-9 pr-4 py-2 border rounded-lg text-sm w-64 focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button className="p-2 hover:bg-gray-100 rounded-lg relative">
              <Bell size={20} />
              <span className="absolute top-1 right-1 h-2 w-2 bg-red-500 rounded-full"></span>
            </button>

            <button className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded-lg">
              <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center">
                <User size={16} className="text-green-600" />
              </div>
              <span className="hidden sm:inline text-sm">Profile</span>
            </button>
          </div>
        </div>
      </header>
      {/* Main Content */}
      <main className="pt-16 min-h-screen">
        <div className="">
          <div className="mx-auto">{children}</div>
        </div>
      </main>
    </div>
  );
}
