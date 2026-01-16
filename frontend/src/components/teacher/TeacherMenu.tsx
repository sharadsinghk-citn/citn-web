import {
  LayoutDashboard,
  BookOpen,
  Users,
  Upload,
  FileText,
  BarChart3,
  User,
  Calendar,
  Award,
  FileCode,
  ClipboardCheck,
} from "lucide-react";

export const teacherMenuItems = [
  {
    title: "Dashboard",
    href: "/teacher/dashboard",
    icon: <LayoutDashboard size={18} />,
  },
  {
    title: "Courses",
    href: "/teacher/courses",
    icon: <BookOpen size={18} />,
    subItems: [
      { title: "All Courses", href: "/teacher/courses" },
      { title: "Students", href: "/teacher/students" },
    ],
  },
  {
    title: "Students",
    href: "/teacher/students",
    icon: <Users size={18} />,
  },
  {
    title: "Attendance",
    href: "/teacher/attendance",
    icon: <ClipboardCheck size={18} />,
  },
  {
    title: "Marks",
    href: "/teacher/marks",
    icon: <Award size={18} />,
  },
  {
    title: "Resources",
    href: "/teacher/resources",
    icon: <Upload size={18} />,
  },
  {
    title: "Assignments",
    href: "/teacher/assignments",
    icon: <FileText size={18} />,
  },
  {
    title: "Profile",
    href: "/teacher/profile",
    icon: <User size={18} />,
  },
];