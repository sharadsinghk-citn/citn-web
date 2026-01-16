"use client";

import { useAuth } from "@/context/AuthContext";
import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Users, Award, Calendar, FileText, Folder } from "lucide-react";

export default function CoursesPage() {
  const { token } = useAuth();
  const [courses, setCourses] = useState([]);

  useEffect(() => {
    if (!token) return;

    fetch("/api/teacher/my/courses")
      .then(res => res.json())
      .then(data => setCourses(data.courses || []));
  }, [token]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Courses</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage and access all your courses
          </p>
        </div>
        <div className="text-sm text-gray-500">
          {courses.length} total courses
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {courses.map((c: any) => (
          <div key={c.CourseId} className="bg-white rounded-xl shadow-sm border p-5 hover:shadow-md transition-shadow">
            <div className="flex items-start gap-4">
              <div className="h-12 w-12 rounded-lg bg-blue-100 flex items-center justify-center">
                <BookOpen className="h-6 w-6 text-blue-600" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900">{c.CourseName}</h3>
                <p className="text-sm text-gray-500 mb-3">Course ID: {c.CourseId}</p>
                
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <div className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    <span>{c.StudentCount || 0} students</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-4 border-t">
              <div className="flex flex-wrap gap-2">
                <Link 
                  href={`/teacher/courses/${c.CourseId}/students`}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100"
                >
                  <Users size={14} />
                  Students
                </Link>
                <Link 
                  href={`/teacher/courses/${c.CourseId}/marks`}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs bg-green-50 text-green-700 rounded-lg hover:bg-green-100"
                >
                  <Award size={14} />
                  Marks
                </Link>
                <Link 
                  href={`/teacher/courses/${c.CourseId}/attendance`}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100"
                >
                  <Calendar size={14} />
                  Attendance
                </Link>
                <Link 
                  href={`/teacher/courses/${c.CourseId}/resources`}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs bg-orange-50 text-orange-700 rounded-lg hover:bg-orange-100"
                >
                  <Folder size={14} />
                  Resources
                </Link>
                <Link 
                  href={`/teacher/courses/${c.CourseId}/assignments`}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100"
                >
                  <FileText size={14} />
                  Assignments
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}