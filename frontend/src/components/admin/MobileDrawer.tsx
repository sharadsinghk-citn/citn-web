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
  Settings,
  FileSpreadsheet,
  Banknote,
  X,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  Lock,
  User,
  Award,
  ClipboardCheck,
  MessageSquareShare,
} from "lucide-react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";
const menuItems = [
  {
    title: "Dashboard",
    href: "/admin/dashboard",
    icon: <LayoutDashboard size={20} />,
  },
  {
    title: "Courses",
    href: "/admin/courses",
    icon: <BookOpen size={20} />,
    subItems: [
      { title: "All Courses", href: "/admin/courses" },
      { title: "Add Course", href: "/admin/courses/add" },
      { title: "Course Audit", href: "/admin/courses/audit" },
    ],
  },
  {
    title: "Students",
    href: "/admin/students",
    icon: <Users size={20} />,
    subItems: [
      { title: "All Students", href: "/admin/students" },
      { title: "Add Student", href: "/admin/students/add" },
      { title: "Assign Course", href: "/admin/students/assign-course" },
      { title: "Marks Management", href: "/admin/marks" },
    ],
  },
  {
    title: "Marks",
    href: "/admin/marks",
    icon: <ClipboardCheck size={20} />,
  },
  {
    title: "Teachers",
    href: "/admin/teachers",
    icon: <UserCog size={20} />,
    subItems: [
      { title: "All Teachers", href: "/admin/teachers" },
      { title: "Add Teacher", href: "/admin/teachers/add" },
      { title: "Assign Course", href: "/admin/teachers/assign-course" },
    ],
  },
  {
    title: "Enrollments",
    href: "/admin/enrollments",
    icon: <FileText size={20} />,
  },
  {
    title: "Fees",
    href: "/admin/fees",
    icon: <CreditCard size={20} />,
    subItems: [
      { title: "Fee Management", href: "/admin/fees" },
      { title: "Collect Fees", href: "/admin/fees/collect" },
    ],
  },
  {
    title: "Communications",
    href: "/admin/communications",
    icon: <MessageSquareShare size={20} />,
    subItems: [
      { title: "Overview & Health", href: "/admin/communications" },
      { title: "Individual Message", href: "/admin/communications?tab=individual" },
      { title: "Bulk Messaging", href: "/admin/communications?tab=bulk" },
      { title: "Fee Reminders", href: "/admin/communications?tab=fee-reminders" },
      { title: "Festivals & Events", href: "/admin/communications?tab=festivals" },
      { title: "Live Campaigns", href: "/admin/communications?tab=campaigns" },
      { title: "Templates", href: "/admin/communications?tab=templates" },
      { title: "Queue & Logs", href: "/admin/communications?tab=queue" },
      { title: "Gateway Settings", href: "/admin/communications?tab=settings" },
    ],
  },
  {
    title: "Master Tables",
    href: "/admin/master",
    icon: <FileSpreadsheet size={20} />,
    subItems: [
      { title: "Master Tables", href: "/admin/master" },
      { title: "Tables", href: "/admin/tables" },
    ],
  },

  {
    title: "Certificates",
    href: "/admin/certificates",
    icon: <Award size={20} />,
  },
  
  {
    title: "Settings",
    href: "/admin/settings",
    icon: <Settings size={20} />,
    subItems: [
      { title: "Update Password", href: "/admin/settings/change-password", icon: <Lock size={16} /> },
      { title: "Users Setting", href: "/admin/settings/users", icon: <User size={16} /> },
    ],
  },
];

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function MobileDrawer({ isOpen, onClose }: MobileDrawerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [expandedItems, setExpandedItems] = useState<string[]>([]);

  const toggleItem = (title: string) => {
    setExpandedItems((prev) =>
      prev.includes(title)
        ? prev.filter((item) => item !== title)
        : [...prev, title]
    );
  };

  const isActive = (href: string) =>
    pathname === href || pathname?.startsWith(href);
  const xmas = isDecorationsActive();

  const handleNavigation = (href: string) => {
    router.push(href);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div
        className="lg:hidden fixed inset-0 bg-black/50 z-40"
        onClick={onClose}
      />

      {/* Drawer */}
      <aside
        className={`
          lg:hidden fixed inset-y-0 left-0 w-72 bg-white z-50 shadow-xl
          transform transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
         style={{marginTop: '4rem',}}
      >
        {/* Header (Fixed Height) */}
        <div
          className={`h-16 flex items-center justify-between px-4 border-b ${
            xmas ? "border-rose-100 bg-rose-50/40" : ""
          }`}
        >
          <h2
            className={`text-lg font-semibold ${
              xmas ? "text-[#8F1025]" : "text-gray-800"
            }`}
          >
            Admin Menu
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-rose-50 hover:text-[#C8102E]"
          >
            <X size={22} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="h-[calc(100vh-4rem)] overflow-y-auto overscroll-contain">
          <nav className="p-2 space-y-1">
            {menuItems.map((item) => (
              <div key={item.title}>
                <button
                  onClick={() =>
                    item.subItems
                      ? toggleItem(item.title)
                      : handleNavigation(item.href)
                  }
                  className={`w-full flex items-center justify-between p-3 rounded-lg transition ${
                    isActive(item.href)
                      ? xmas
                        ? "bg-[#C8102E] text-white shadow-sm"
                        : "bg-blue-50 text-blue-700"
                      : xmas
                      ? "text-gray-700 hover:bg-rose-50/70 hover:text-[#8F1025]"
                      : "text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {item.icon}
                    <span className="font-medium">{item.title}</span>
                  </div>
                  {item.subItems &&
                    (expandedItems.includes(item.title) ? (
                      <ChevronUp size={18} />
                    ) : (
                      <ChevronDown size={18} />
                    ))}
                </button>

                {item.subItems && expandedItems.includes(item.title) && (
                  <div className="ml-8 space-y-1">
                    {item.subItems.map((sub) => (
                      <button
                        key={sub.title}
                        onClick={() => handleNavigation(sub.href)}
                        className={`w-full text-left p-2 rounded-lg text-sm transition ${
                          pathname === sub.href
                            ? xmas
                              ? "bg-rose-50 font-medium text-[#C8102E]"
                              : "bg-gray-100 font-medium"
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

          {/* Quick Actions */}
          <div className="p-4 border-t">
            <button
              onClick={() => handleNavigation("/admin/students/add")}
              className={`w-full flex items-center gap-2 p-3 rounded-lg mb-2 font-medium transition ${
                xmas
                  ? "bg-[#C8102E] text-white hover:bg-[#8F1025]"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              <GraduationCap size={18} />
              Add New Student
            </button>

            <button
              onClick={() => handleNavigation("/admin/fees/collect")}
              className={`w-full flex items-center gap-2 p-3 rounded-lg font-medium transition ${
                xmas
                  ? "border border-rose-200 bg-rose-50/60 text-[#C8102E] hover:bg-rose-100/70"
                  : "bg-green-50 text-green-700"
              }`}
            >
              <Banknote size={18} />
              Collect Fees
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
