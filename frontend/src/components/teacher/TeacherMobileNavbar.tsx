"use client";

import { useRouter, usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  Upload,
  FileText,
  MoreVertical,
} from "lucide-react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

const mobileMenu = [
  { title: "Dashboard", href: "/teacher/dashboard", icon: <LayoutDashboard size={20} /> },
  { title: "Courses", href: "/teacher/courses", icon: <BookOpen size={20} /> },
  { title: "Resources", href: "/teacher/resources", icon: <Upload size={20} /> },
  { title: "Assignments", href: "/teacher/assignments", icon: <FileText size={20} /> },
  { title: "More", href: "#", icon: <MoreVertical size={20} />, isMore: true },
];

export default function TeacherMobileNavbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const router = useRouter();
  const pathname = usePathname();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href);
  const xmas = isDecorationsActive();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-border z-40">
      <div className="flex justify-around h-16">
        {mobileMenu.map((item) => (
          <button
            key={item.title}
            onClick={() =>
              item.isMore ? onOpenMenu() : router.push(item.href)
            }
            className={`flex flex-col items-center justify-center flex-1 transition-colors
              ${
                isActive(item.href)
                  ? xmas
                    ? "text-[#C8102E] bg-rose-50"
                    : "text-amber-700 bg-amber-50"
                  : xmas
                  ? "text-stone-500 hover:text-[#C8102E]"
                  : "text-stone-500"
              }`}
          >
            {item.icon}
            <span className="text-xs mt-1">{item.title}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
