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
  ClipboardCheck,
  Images,
  MessageSquareShare,
  Fingerprint,
} from "lucide-react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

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
      { title: "Categories", href: "/admin/courses/categories" },
      { title: "Tags", href: "/admin/courses/tags" },
      { title: "Course Audit", href: "/admin/courses/audit" },
    ],
  },
  {
    title: "Content",
    href: "/admin/content/gallery",
    icon: <Images size={18} />,
    subItems: [
      { title: "Gallery", href: "/admin/content/gallery" },
      { title: "Gallery categories", href: "/admin/content/gallery/categories" },
      { title: "Social media (Instagram)", href: "/admin/content/social" },
      { title: "YouTube videos", href: "/admin/content/videos" },
      { title: "Homepage", href: "/admin/content/homepage" },
      { title: "Page sections", href: "/admin/content/sections" },
      { title: "Media library", href: "/admin/content/media" },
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
      { title: "Marks Management", href: "/admin/marks" },
    ],
  },
  {
    title: "Marks",
    href: "/admin/marks",
    icon: <ClipboardCheck size={18} />,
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
    title: "Communications",
    href: "/admin/communications",
    icon: <MessageSquareShare size={18} />,
    subItems: [
      { title: "Overview & Health", href: "/admin/communications" },
      { title: "Individual Message", href: "/admin/communications?tab=individual" },
      { title: "Bulk Messaging", href: "/admin/communications?tab=bulk" },
      { title: "Fee Reminders", href: "/admin/communications?tab=fee-reminders" },
      { title: "Festivals & Events", href: "/admin/communications?tab=festivals" },
      { title: "Live Campaigns", href: "/admin/communications?tab=campaigns" },
      { title: "Templates", href: "/admin/communications?tab=templates" },
      { title: "Queue & Logs", href: "/admin/communications?tab=queue" },
      { title: "Consent & Opt-Outs", href: "/admin/communications?tab=preferences" },
      { title: "Gateway Settings", href: "/admin/communications?tab=settings" },
    ],
  },
  {
    title: "Biometric Attendance",
    href: "/admin/biometric",
    icon: <Fingerprint size={18} />,
    subItems: [
      { title: "Device & Sync", href: "/admin/biometric?tab=device" },
      { title: "Users & Mapping", href: "/admin/biometric?tab=users" },
      { title: "Attendance & Report", href: "/admin/biometric?tab=attendance" },
      { title: "Punches & Audit", href: "/admin/biometric?tab=logs" },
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
    title: "Certificates",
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

  useEffect(() => {
    const active = menuItems.find((item) =>
      item.subItems?.some((sub) => pathname.startsWith(sub.href))
    );
    if (active) setExpanded(active.title);
  }, [pathname]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href);
  const xmas = isDecorationsActive();

  return (
    <aside
      className={`flex h-full flex-col bg-white transition-all duration-300 ${
        collapsed ? "w-16" : "w-64"
      }`}
    >
      <div className="flex items-center justify-between border-b border-border px-3 py-3">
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
          className="rounded-lg p-1.5 hover:bg-rose-50 hover:text-[#C8102E]"
        >
          {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      <nav className="sidebar-scroll flex-1 space-y-1 overflow-y-auto px-2 py-3">
        {menuItems.map((item) => {
          const opened = expanded === item.title;
          const active = isActive(item.href);

          return (
            <div key={item.title}>
              <button
                onClick={() => {
                  if (item.subItems) {
                    setExpanded(opened ? null : item.title);
                  } else {
                    router.push(item.href);
                  }
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? xmas
                      ? "bg-[#C8102E] text-white shadow-[0_6px_16px_-6px_rgba(200,16,46,0.45)]"
                      : "bg-ink text-white"
                    : xmas
                    ? "text-stone-600 hover:bg-rose-50/70 hover:text-[#8F1025]"
                    : "text-stone-600 hover:bg-cream hover:text-ink"
                }`}
              >
                {item.icon}
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left">{item.title}</span>
                    {item.subItems && (
                      <ChevronRight
                        size={14}
                        className={`transition ${opened ? "rotate-90" : ""}`}
                      />
                    )}
                  </>
                )}
              </button>

              {!collapsed && item.subItems && opened && (
                <div className="ml-6 mt-1 space-y-1">
                  {item.subItems.map((sub) => (
                    <button
                      key={sub.title}
                      onClick={() => router.push(sub.href)}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                        pathname === sub.href
                          ? xmas
                            ? "bg-rose-50 font-medium text-[#C8102E]"
                            : "bg-amber-50 font-medium text-amber-800"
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
          );
        })}
      </nav>

      {!collapsed && (
        <div
          className={`space-y-2 border-t border-border p-3 ${
            xmas ? "bg-rose-50/40" : "bg-cream/60"
          }`}
        >
          <div
            className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${
              xmas ? "text-[#8F1025]" : "text-stone-400"
            }`}
          >
            Quick actions
          </div>
          <button
            onClick={() => router.push("/admin/students/add")}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
              xmas
                ? "bg-[#C8102E] text-white shadow-sm hover:bg-[#8F1025]"
                : "bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <GraduationCap size={14} />
            New student
          </button>
          <button
            onClick={() => router.push("/admin/fees")}
            className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${
              xmas
                ? "border border-rose-200 bg-white text-[#C8102E] hover:bg-rose-50"
                : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
            }`}
          >
            <Banknote size={14} />
            Collect fee
          </button>
        </div>
      )}
    </aside>
  );
}
