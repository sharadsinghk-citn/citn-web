"use client";

import { useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  UserCog,
  CreditCard,
  FileText,
  Settings,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  FileSpreadsheet,
  Banknote,
  Award,
} from "lucide-react";

const menuItems = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: <LayoutDashboard size={18} />,
  },
  {
    title: "Courses",
    href: "/admin/courses",
    icon: <BookOpen size={18} />,
    subItems: [
      { title: "All Courses", href: "/admin/courses" },
      { title: "Add Course", href: "/admin/courses/add" },
      { title: "Course Audit", href: "/admin/courses/audit" },
    ],
  },
  {
    title: "Students",
    href: "/admin/students",
    icon: <Users size={18} />,
    subItems: [
      { title: "All Students", href: "/admin/students" },
      { title: "Add Student", href: "/admin/students/add" },
      { title: "Assign Course", href: "/admin/students/assign-course" },
    ],
  },
  {
    title: "Teachers",
    href: "/admin/teachers",
    icon: <UserCog size={18} />,
    subItems: [
      { title: "All Teachers", href: "/admin/teachers" },
      { title: "Add Teacher", href: "/admin/teachers/add" },
      { title: "Assign Course", href: "/admin/teachers/assign-course" },
    ],
  },
  {
    title: "Enrollments",
    href: "/admin/enrollments",
    icon: <FileText size={18} />,
  },
  {
    title: "Fees",
    href: "/admin/fees",
    icon: <CreditCard size={18} />,
    subItems: [
      { title: "Fee Management", href: "/admin/fees" },
      { title: "Collect Fees", href: "/admin/fees/collect" },
    ],
  },
  {
    title: "Master Tables",
    href: "/admin/master",
    icon: <FileSpreadsheet size={18} />,
    subItems: [
      { title: "Master Tables", href: "/admin/master" },
      { title: "Tables", href: "/admin/tables" },
    ],
  },
  {
    title: "Generate Certificate",
    href: "/admin/certificates",
    icon: <Award size={18} />,
  },
  {
    title: "Settings",
    href: "/admin/settings",
    icon: <Settings size={18} />,
    subItems: [
      { title: "Update Password", href: "/admin/settings/change-password" },
      { title: "Users Setting", href: "/admin/settings/users" },
    ],
  },
];

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();

  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  /* Auto expand active menu */
  useEffect(() => {
    const active = menuItems.find((item) =>
      item.subItems?.some((sub) => pathname.startsWith(sub.href))
    );

    if (active) setExpanded(active.title);
  }, [pathname]);

  const isActive = (href: string) => {
    return pathname === href || pathname.startsWith(href);
  };

  return (
    <aside
      className={`
        sticky top-[72px]
        h-[calc(100vh-72px)]
        bg-white border-r
        flex flex-col
        transition-all duration-300
        z-30
        ${collapsed ? "w-16" : "w-64"}
      `}
    >
      {/* HEADER */}
      <div className="flex justify-between items-center px-3 py-3 border-b">
        {!collapsed && (
          <span className="font-semibold text-sm text-gray-600">
            Admin Panel
          </span>
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded hover:bg-gray-100"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* MENU (Scrollable) */}
     <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1 sidebar-scroll">

        {menuItems.map((item) => {
          const opened = expanded === item.title;

          return (
            <div key={item.title}>
              {/* MAIN BUTTON */}
              <button
                onClick={() => {
                  if (item.subItems) {
                    setExpanded(opened ? null : item.title);
                  } else {
                    router.push(item.href);
                  }
                }}
                className={`
                  w-full flex items-center gap-3
                  px-3 py-2.5 rounded-lg
                  text-sm font-medium
                  transition
                  ${
                    isActive(item.href)
                      ? "bg-gray-900 text-white"
                      : "text-gray-700 hover:bg-gray-100"
                  }
                `}
              >
                {item.icon}

                {!collapsed && (
                  <>
                    <span className="flex-1 text-left">
                      {item.title}
                    </span>

                    {item.subItems && (
                      <ChevronRight
                        size={14}
                        className={`transition ${
                          opened ? "rotate-90" : ""
                        }`}
                      />
                    )}
                  </>
                )}
              </button>

              {/* SUB MENU */}
              {!collapsed && item.subItems && opened && (
                <div className="ml-6 mt-1 space-y-1">
                  {item.subItems.map((sub) => (
                    <button
                      key={sub.title}
                      onClick={() => router.push(sub.href)}
                      className={`
                        w-full text-left
                        px-3 py-2 rounded-md text-sm
                        transition
                        ${
                          pathname === sub.href
                            ? "bg-gray-200 text-gray-900 font-medium"
                            : "text-gray-600 hover:bg-gray-50"
                        }
                      `}
                    >
                      {sub.title}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* FOOTER ACTIONS */}
      {!collapsed && (
        <div className="p-3 border-t bg-gray-50 space-y-2">
          <div className="text-xs text-gray-500">Quick Actions</div>

          <button
            onClick={() => router.push("/admin/students/add")}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100"
          >
            <GraduationCap size={14} />
            New Student
          </button>

          <button
            onClick={() => router.push("/admin/fees")}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-green-50 text-green-700 hover:bg-green-100"
          >
            <Banknote size={14} />
            Collect Fee
          </button>
        </div>
      )}
    </aside>
  );
}
