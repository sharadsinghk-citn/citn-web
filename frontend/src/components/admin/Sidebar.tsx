"use client";

import { useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  UserCog,
  CreditCard,
  FileText,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  FileSpreadsheet,
  Banknote,
  Download,
  Upload,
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
  const [expandedItems, setExpandedItems] = useState<string[]>([]);

  const toggleItem = (title: string) => {
    setExpandedItems((prev) =>
      prev.includes(title)
        ? prev.filter((item) => item !== title)
        : [...prev, title]
    );
  };

  const isActive = (href: string) => {
    return pathname === href || pathname?.startsWith(href);
  };

  return (
    <aside
      className={`bg-white border-r h-[calc(100vh-72px)] fixed left-0 top-[72px] transition-all duration-300 ${
        collapsed ? "w-16" : "w-64"
      } z-40`}
    >
      {/* Toggle Button */}
      <div className="flex justify-end p-4 border-b">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-1.5 rounded-md hover:bg-gray-100"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Menu Items */}
      <nav className="p-2 space-y-1">
        {menuItems.map((item) => (
          <div key={item.title}>
            <button
              onClick={() => {
                if (item.subItems) {
                  toggleItem(item.title);
                } else {
                  router.push(item.href);
                }
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive(item.href)
                  ? "bg-gray-900 text-white"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              <span className="flex-shrink-0">{item.icon}</span>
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

            {/* Sub Items */}
            {!collapsed && item.subItems && expandedItems.includes(item.title) && (
              <div className="ml-8 mt-1 space-y-1">
                {item.subItems.map((subItem) => (
                  <button
                    key={subItem.title}
                    onClick={() => router.push(subItem.href)}
                    className={`w-full text-left px-3 py-2 rounded text-sm ${
                      pathname === subItem.href
                        ? "bg-gray-100 text-gray-900"
                        : "text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {subItem.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>

      {/* Quick Stats */}
      {!collapsed && (
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t">
          <div className="text-xs text-gray-500 mb-2">Quick Actions</div>
          <div className="space-y-2">
            <button
              onClick={() => router.push("/admin/students/add")}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100"
            >
              <GraduationCap size={14} />
              New Student
            </button>
            <button
              onClick={() => router.push("/admin/fees")}
              className="w-full flex items-center gap-2 px-3 py-2 text-sm bg-green-50 text-green-700 rounded-lg hover:bg-green-100"
            >
              <Banknote size={14} />
              Collect Fee
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}