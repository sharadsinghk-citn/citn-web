"use client";

import { useState } from "react";
import { Database, Users, BookOpen, FileText, Settings } from "lucide-react";
import Link from "next/link";

const masterTables = [
  {
    name: "Employee Types",
    count: 3,
    icon: <Users size={20} />,
    href: "/admin/master/employee-types",
    color: "blue",
  },
  {
    name: "Post Types",
    count: 5,
    icon: <Users size={20} />,
    href: "/admin/master/post-types",
    color: "green",
  },
  {
    name: "Master Course",
    count: 12,
    icon: <BookOpen size={20} />,
    href: "/admin/courses",
    color: "purple",
  },
  {
    name: "Master Exam",
    count: 8,
    icon: <FileText size={20} />,
    href: "/admin/master/exams",
    color: "orange",
  },
  {
    name: "Master Grade",
    count: 5,
    icon: <Settings size={20} />,
    href: "/admin/master/grades",
    color: "red",
  },
  {
    name: "Master User Type",
    count: 3,
    icon: <Users size={20} />,
    href: "/admin/master/user-types",
    color: "blue",
  },
  {
    name: "Designations",
    count: 7,
    icon: <Users size={20} />,
    href: "/admin/master/designations",
    color: "green",
  },
  {
    name: "Holidays",
    count: 15,
    icon: <Database size={20} />,
    href: "/admin/master/holidays",
    color: "purple",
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
          <div
            key={table.name}
            className="bg-white rounded-xl border p-5 hover:shadow-sm transition-shadow cursor-pointer"
            onClick={() => (window.location.href = table.href)}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">{table.name}</p>
                <p className="text-2xl font-bold mt-2">{table.count}</p>
                <p className="text-xs text-gray-400 mt-1">records</p>
              </div>
              <div
                className={`p-3 rounded-lg ${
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
          </div>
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