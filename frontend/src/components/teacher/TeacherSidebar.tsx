"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { teacherMenuItems } from "./TeacherMenu";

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

  return (
    <aside
      className={`hidden lg:block bg-white border-r fixed left-0 top-[72px]
      h-[calc(100vh-72px)] transition-all duration-300 z-40
      ${collapsed ? "w-16" : "w-64"}`}
    >
      {/* Collapse Toggle */}
      <div className="flex justify-end p-3 border-b">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-md hover:bg-gray-100"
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
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                ${
                  isActive(item.href)
                    ? "bg-blue-600 text-white"
                    : "text-gray-700 hover:bg-gray-100"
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
                      className={`w-full text-left px-3 py-2 rounded text-sm
                        ${
                          pathname === sub.href
                            ? "bg-blue-50 text-blue-700"
                            : "text-gray-600 hover:bg-gray-50"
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