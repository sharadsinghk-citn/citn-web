"use client";

import { useRouter, usePathname } from "next/navigation";
import { 
  LayoutDashboard, 
  BookOpen, 
  Users, 
  CreditCard,
  MoreVertical,
} from "lucide-react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

const mobileMenuItems = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: <LayoutDashboard size={20} />,
  },
  {
    title: "Courses",
    href: "/admin/courses",
    icon: <BookOpen size={20} />,
  },
  {
    title: "Students",
    href: "/admin/students",
    icon: <Users size={20} />,
  },
  {
    title: "Fees",
    href: "/admin/fees",
    icon: <CreditCard size={20} />,
  },
  {
    title: "More",
    href: "#",
    icon: <MoreVertical size={20} />,
    isMore: true,
  },
];

export default function MobileNavbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const router = useRouter();
  const pathname = usePathname();

  const handleNavigation = (href: string, isMore?: boolean) => {
    if (isMore) {
      onOpenMenu();
    } else {
      router.push(href);
    }
  };

  const isActive = (href: string) => {
    return pathname === href || pathname?.startsWith(href);
  };
  const xmas = isDecorationsActive();

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-border shadow-lg z-40 safe-area-bottom">
      <div className="flex items-center justify-around h-16 px-2">
        {mobileMenuItems.map((item) => (
          <button
            key={item.title}
            onClick={() => handleNavigation(item.href, item.isMore)}
            className={`flex flex-col items-center justify-center p-2 flex-1 min-w-0 ${
              isActive(item.href) 
                ? xmas
                  ? "text-[#C8102E] bg-rose-50 rounded-lg"
                  : "text-amber-700 bg-amber-50 rounded-lg" 
                : xmas
                ? "text-stone-500 hover:text-[#C8102E]"
                : "text-stone-500 hover:text-amber-600"
            } transition-colors duration-200`}
          >
            <div
              className={
                isActive(item.href)
                  ? xmas
                    ? "text-[#C8102E]"
                    : "text-amber-700"
                  : "text-stone-400"
              }
            >
              {item.icon}
            </div>
            <span className="text-xs mt-1 font-medium truncate w-full text-center">
              {item.title}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}