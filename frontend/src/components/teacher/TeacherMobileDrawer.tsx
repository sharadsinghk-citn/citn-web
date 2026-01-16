"use client";

import { useRouter, usePathname } from "next/navigation";
import { X, ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { teacherMenuItems } from "./TeacherMenu";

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

  const toggle = (title: string) => {
    setExpanded((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />

      <aside className="fixed left-0 top-0 h-full w-72 bg-white z-50 shadow-xl">
        <div className="h-16 flex items-center justify-between px-4 border-b">
          <h2 className="font-semibold">Teacher Menu</h2>
          <button onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <nav className="p-2 space-y-1 overflow-y-auto">
          {teacherMenuItems.map((item) => (
            <div key={item.title}>
              <button
                onClick={() =>
                  item.subItems ? toggle(item.title) : router.push(item.href)
                }
                className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-gray-50"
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
                      onClick={() => router.push(sub.href)}
                      className={`block w-full text-left px-3 py-2 text-sm rounded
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
    </>
  );
}