"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { teacherMenuItems } from "./TeacherMenu";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

export default function TeacherSidebar() {
  const router = useRouter();
  const pathname = usePathname();

  const [collapsed, setCollapsed] = useState(false);
  const [expandedItems, setExpandedItems] = useState<string[]>([]);

  const toggleItem = (title: string) => {
    setExpandedItems((prev) =>
      prev.includes(title)
        ? prev.filter((t) => t !== title)
        : [...prev, title]
    );
  };

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href);
  const xmas = isDecorationsActive();

  return (
    <aside
      className={`hidden lg:block bg-white border-r border-border fixed left-0 top-16
      h-[calc(100vh-4rem)] transition-all duration-300 z-40
      ${collapsed ? "w-16" : "w-64"}`}
    >
      {/* Collapse Toggle */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-border">
        {!collapsed && (
          <span
            className={`text-xs font-semibold uppercase tracking-[0.16em] ${
              xmas ? "text-[#C8102E]" : "text-stone-400"
            }`}
          >
            Menu
          </span>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-md hover:bg-rose-50 hover:text-[#C8102E]"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Menu */}
      <nav className="p-2 space-y-1">
        {teacherMenuItems.map((item) => (
          <div key={item.title}>
            <button
              onClick={() =>
                item.subItems
                  ? toggleItem(item.title)
                  : router.push(item.href)
              }
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition
                ${
                  isActive(item.href)
                    ? xmas
                      ? "bg-[#C8102E] text-white shadow-[0_6px_16px_-6px_rgba(200,16,46,0.45)]"
                      : "bg-ink text-white"
                    : xmas
                    ? "text-stone-600 hover:bg-rose-50/70 hover:text-[#8F1025]"
                    : "text-stone-600 hover:bg-cream"
                }`}
            >
              {item.icon}
              {!collapsed && (
                <>
                  <span className="flex-1 text-left">{item.title}</span>
                  {item.subItems && (
                    <ChevronRight
                      size={14}
                      className={`transition-transform ${
                        expandedItems.includes(item.title) ? "rotate-90" : ""
                      }`}
                    />
                  )}
                </>
              )}
            </button>

            {!collapsed &&
              item.subItems &&
              expandedItems.includes(item.title) && (
                <div className="ml-8 mt-1 space-y-1">
                  {item.subItems.map((sub) => (
                    <button
                      key={sub.title}
                      onClick={() => router.push(sub.href)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition
                        ${
                          pathname === sub.href
                            ? xmas
                              ? "bg-rose-50 font-medium text-[#C8102E]"
                              : "bg-amber-50 text-amber-800"
                            : xmas
                            ? "text-stone-500 hover:bg-rose-50/50 hover:text-[#8F1025]"
                            : "text-stone-500 hover:bg-cream"
                        }`}
                    >
                      {sub.title}
                    </button>
                  ))}
                </div>
              )}
          </div>
        ))}
      </nav>
    </aside>
  );
}