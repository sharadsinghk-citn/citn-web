"use client";

import {
  Database,
  Users,
  BookOpen,
  FileText,
  Settings,
  Calendar,
  Briefcase,
  CreditCard,
  Clock,
  Tag,
} from "lucide-react";
import Link from "next/link";

const masterTables = [
  {
    name: "Master Exam",
    tableName: "MasterExam",
    description: "Exam types, theory, practical, viva & max marks",
    icon: <FileText size={20} />,
    href: "/admin/tables/MasterExam",
    color: "orange",
  },
  {
    name: "Master Course",
    tableName: "MasterCourse",
    description: "Courses, fees, duration & web visibility",
    icon: <BookOpen size={20} />,
    href: "/admin/tables/MasterCourse",
    color: "purple",
  },
  {
    name: "Master Grade",
    tableName: "MasterGrade",
    description: "Grading thresholds & grade definitions",
    icon: <Settings size={20} />,
    href: "/admin/tables/MasterGrade",
    color: "red",
  },
  {
    name: "Employee Types",
    tableName: "MasterEmployeeType",
    description: "Employee category definitions",
    icon: <Users size={20} />,
    href: "/admin/tables/MasterEmployeeType",
    color: "blue",
  },
  {
    name: "Post Types",
    tableName: "MasterPostType",
    description: "Staff & faculty post classifications",
    icon: <Briefcase size={20} />,
    href: "/admin/tables/MasterPostType",
    color: "green",
  },
  {
    name: "Designations",
    tableName: "MasterDesignation",
    description: "Employee designations & roles",
    icon: <Users size={20} />,
    href: "/admin/tables/MasterDesignation",
    color: "green",
  },
  {
    name: "Master User Type",
    tableName: "MasterUserType",
    description: "System user access roles",
    icon: <Users size={20} />,
    href: "/admin/tables/MasterUserType",
    color: "blue",
  },
  {
    name: "Holidays",
    tableName: "MasterHoliday",
    description: "Academic & institutional holidays",
    icon: <Calendar size={20} />,
    href: "/admin/tables/MasterHoliday",
    color: "purple",
  },
  {
    name: "Installment Options",
    tableName: "MasterInstallmentOption",
    description: "Fee installment plans",
    icon: <CreditCard size={20} />,
    href: "/admin/tables/MasterInstallmentOption",
    color: "orange",
  },
  {
    name: "Leave Types",
    tableName: "MasterLeaveType",
    description: "Leave categories",
    icon: <Calendar size={20} />,
    href: "/admin/tables/MasterLeaveType",
    color: "red",
  },
  {
    name: "Time Table",
    tableName: "MasterTimeTable",
    description: "Batch & class timing slots",
    icon: <Clock size={20} />,
    href: "/admin/tables/MasterTimeTable",
    color: "blue",
  },
  {
    name: "Student Initial Codes",
    tableName: "StudentInitialCode",
    description: "Enrollment number prefixes",
    icon: <Tag size={20} />,
    href: "/admin/tables/StudentInitialCode",
    color: "green",
  },
];

export default function MasterTablesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Master Tables</h1>
        <p className="text-gray-600">Manage system configuration tables</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {masterTables.map((table) => (
          <Link
            key={table.tableName}
            href={table.href}
            className="bg-white rounded-xl border p-5 hover:shadow-sm hover:border-blue-300 transition-all block"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-gray-900">{table.name}</p>
                <p className="text-xs font-mono text-gray-400 mt-0.5">
                  {table.tableName}
                </p>
                <p className="text-xs text-gray-500 mt-2">
                  {table.description}
                </p>
              </div>
              <div
                className={`p-3 rounded-lg shrink-0 ${
                  table.color === "blue"
                    ? "bg-blue-50 text-blue-700"
                    : table.color === "green"
                    ? "bg-green-50 text-green-700"
                    : table.color === "purple"
                    ? "bg-purple-50 text-purple-700"
                    : table.color === "orange"
                    ? "bg-orange-50 text-orange-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                {table.icon}
              </div>
            </div>
          </Link>
        ))}
      </div>

      <div className="bg-white rounded-xl border p-6">
        <h2 className="text-lg font-semibold mb-4">Table Management</h2>
        <div className="space-y-4">
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div>
              <p className="font-medium">Generic Table CRUD</p>
              <p className="text-sm text-gray-500">
                Access any table with generic endpoints
              </p>
            </div>
            <Link href="/admin/tables">
              <button className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">
                Open Updation Console
              </button>
            </Link>
          </div>
          <div className="flex items-center justify-between p-3 border rounded-lg">
            <div>
              <p className="font-medium">Database Schema</p>
              <p className="text-sm text-gray-500">
                View and manage database structure
              </p>
            </div>
            <Link href="/admin/tables">
              <button className="px-4 py-2 border rounded-lg hover:bg-gray-50 text-sm">
                View Schema
              </button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
