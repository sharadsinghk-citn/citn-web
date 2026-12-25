"use client";

import { useRouter, usePathname } from "next/navigation";
import { X, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { teacherMenuItems } from "./TeacherMenu";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

export default function TeacherMobileDrawer({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [expanded, setExpanded] = useState<string[]>([]);

  if (!isOpen) return null;

  const xmas = isDecorationsActive();
  const isActive = (href: string) =>
    pathname === href || pathname?.startsWith(href);

  const toggle = (title: string) => {
    setExpanded((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />

      <aside className="fixed left-0 top-0 h-full w-72 bg-white z-50 shadow-xl">
        <div
          className={`h-16 flex items-center justify-between px-4 border-b ${
            xmas ? "border-rose-100 bg-rose-50/40" : ""
          }`}
        >
          <h2 className={`font-semibold ${xmas ? "text-[#8F1025]" : ""}`}>
            Teacher Menu
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-rose-50 hover:text-[#C8102E]"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="p-2 space-y-1 overflow-y-auto">
          {teacherMenuItems.map((item) => (
            <div key={item.title}>
              <button
                onClick={() => {
                  if (item.subItems) {
                    toggle(item.title);
                  } else {
                    router.push(item.href);
                    onClose();
                  }
                }}
                className={`w-full flex items-center justify-between p-3 rounded-lg transition ${
                  isActive(item.href)
                    ? xmas
                      ? "bg-[#C8102E] text-white shadow-sm"
                      : "bg-gray-100 font-medium"
                    : xmas
                    ? "text-gray-700 hover:bg-rose-50/70 hover:text-[#8F1025]"
                    : "hover:bg-gray-50"
                }`}
              >
                <div className="flex gap-3 items-center">
                  {item.icon}
                  <span>{item.title}</span>
                </div>
                {item.subItems &&
                  (expanded.includes(item.title) ? (
                    <ChevronUp size={16} />
                  ) : (
                    <ChevronDown size={16} />
                  ))}
              </button>

              {item.subItems && expanded.includes(item.title) && (
                <div className="ml-8 space-y-1">
                  {item.subItems.map((sub) => (
                    <button
                      key={sub.title}
                      onClick={() => {
                        router.push(sub.href);
                        onClose();
                      }}
                      className={`block w-full text-left px-3 py-2 text-sm rounded transition
                        ${
                          pathname === sub.href
                            ? xmas
                              ? "bg-rose-50 font-medium text-[#C8102E]"
                              : "bg-blue-50 text-blue-700"
                            : xmas
                            ? "text-gray-600 hover:bg-rose-50/50 hover:text-[#8F1025]"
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
    </>
  );
}