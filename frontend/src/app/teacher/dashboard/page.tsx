"use client";

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import StatsCard from "@/components/teacher/StatsCard";
import {
  BookOpen,
  Upload,
  FileText,
  Users,
} from "lucide-react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

export default function TeacherDashboard() {
  const { token } = useAuth();
  const xmas = isDecorationsActive();

  const [courses, setCourses] = useState<any[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [studentsCount, setStudentsCount] = useState(0);
  const [assignmentsCount, setAssignmentsCount] = useState(0);

  useEffect(() => {
    if (!token) return;

    fetch("/api/teacher/my/courses")
      .then(res => res.json())
      .then(data => setCourses(data.courses || []));

    fetch("/api/teacher/my/resources")
      .then(res => res.json())
      .then(data => setResources(data.resources || []));

    fetch("/api/teacher/mycourse/students")
      .then(res => res.json())
      .then(data => setStudentsCount(data.count || 0));
  }, [token]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold text-ink">Teacher dashboard</h1>
          {xmas && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-[#C8102E]">
              Festive View
            </span>
          )}
        </div>
        <div className="text-sm text-stone-500">
          Welcome back — here’s today’s classroom overview.
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Courses"
          value={courses.length}
          icon={<BookOpen size={22} />}
        />

        <StatsCard
          title="Resources"
          value={resources.length}
          icon={<Upload size={22} />}
        />

        <StatsCard
          title="Assignments"
          value={assignmentsCount}
          icon={<FileText size={22} />}
        />

        <StatsCard
          title="Students"
          value={studentsCount}
          icon={<Users size={22} />}
        />
      </div>

      {/* Recent Activity */}
      <div
        className={`relative overflow-hidden bg-white rounded-2xl shadow-sm border p-6 ${
          xmas ? "border-rose-100/90" : ""
        }`}
      >
        {xmas && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />
        )}
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Activity</h2>
        <div className="space-y-3">
          {courses.slice(0, 3).map((course) => (
            <div
              key={course.CourseId}
              className={`flex items-center justify-between p-3 rounded-xl transition ${
                xmas
                  ? "border border-transparent hover:border-rose-100 hover:bg-rose-50/40"
                  : "hover:bg-gray-50"
              }`}
            >
              <div>
                <p className="font-medium text-gray-900">{course.CourseName}</p>
                <p
                  className={`text-sm ${
                    xmas ? "text-[#C8102E]" : "text-gray-500"
                  }`}
                >
                  Active course
                </p>
              </div>
              <div
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  xmas
                    ? "bg-rose-50 text-[#8F1025] ring-1 ring-rose-100"
                    : "text-sm text-gray-500"
                }`}
              >
                {course.Students || 0} students
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}