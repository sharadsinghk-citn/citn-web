"use client";

import { useEffect, useState } from "react";
import DataTable from "@/components/admin/DataTable";
import StatsCard from "@/components/admin/StatsCard";
import { RefreshCw, BookOpen } from "lucide-react";

export default function CourseAuditPage() {
  const [facultyAudit, setFacultyAudit] = useState<any[]>([]);
  const [studentAudit, setStudentAudit] = useState<any[]>([]);
  const [courseStats, setCourseStats] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    try {
      setLoading(true);

      /* ================= FACULTY AUDIT ================= */
      const facultyRes = await fetch("/api/admin/course-audit");
      const facultyData = await facultyRes.json();
      setFacultyAudit(Array.isArray(facultyData) ? facultyData : []);

      /* ================= STUDENT AUDIT ================= */
      const studentRes = await fetch("/api/admin/students");
      const studentData = await studentRes.json();
      setStudentAudit(Array.isArray(studentData) ? studentData : []);

      /* ================= COURSE STATS ================= */
      const courseRes = await fetch("/api/admin/courses");
      const courses = await courseRes.json();

      const stats: any[] = [];

      for (const c of courses) {
        const r = await fetch(`/api/admin/courses/${c.CourseId}/students`);
        const students = await r.json();

        stats.push({
          CourseId: c.CourseId,
          CourseName: c.CourseName,
          TotalStudents: Array.isArray(students) ? students.length : 0,
        });
      }

      setCourseStats(stats);
    } catch (err) {
      console.error("Course audit load failed", err);
      setFacultyAudit([]);
      setStudentAudit([]);
      setCourseStats([]);
    } finally {
      setLoading(false);
    }
  };

  /* ================= FACULTY COLUMNS ================= */
  const facultyColumns = [
    { header: "Course", accessor: "CourseName" },
    { header: "Teacher", accessor: "EmployeeName" },
    {
      header: "Status",
      accessor: "TeacherStatus",
      cell: (v: string) => (
        <span
          className={`px-2 py-1 rounded-full text-xs ${
            v === "Active"
              ? "bg-green-100 text-green-800"
              : "bg-gray-200 text-gray-700"
          }`}
        >
          {v}
        </span>
      ),
    },
    {
      header: "Assigned On",
      accessor: "TeacherAssignedOn",
      cell: (v: string) =>
        v ? new Date(v).toLocaleDateString("en-IN") : "-",
    },
  ];

  /* ================= STUDENT COLUMNS ================= */
  const studentColumns = [
    { header: "Student", accessor: "StudentFirstName" },
    { header: "Reg No", accessor: "RegistrationNumber" },
    { header: "Courses", accessor: "CourseNames" },
    {
      header: "Status",
      accessor: "Active",
      cell: (v: number) => (
        <span
          className={`px-2 py-1 rounded-full text-xs ${
            v === 1
              ? "bg-green-100 text-green-800"
              : "bg-gray-200 text-gray-700"
          }`}
        >
          {v === 1 ? "Active" : "Inactive"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-10">
      {/* ================= HEADER ================= */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Course Audit</h1>
          <p className="text-gray-600">
            Faculty assignment, student enrollment & course statistics
          </p>
        </div>

        <button
          onClick={fetchAll}
          className="flex gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-gray-500">
          Loading audit data...
        </div>
      ) : (
        <>
          {/* ================= COURSE STATS CARDS ================= */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {courseStats.map((c) => (
              <StatsCard
                key={c.CourseId}
                title={c.CourseName}
                value={c.TotalStudents}
                subtitle="Total Enrolled Students"
                icon={BookOpen}
                color="blue"
              />
            ))}
          </div>

          {/* ================= FACULTY TABLE ================= */}
          <DataTable
            title="Faculty Course Assignment"
            columns={facultyColumns}
            data={facultyAudit}
            searchable
            pagination
            pageSize={10}
          />

          {/* ================= STUDENT TABLE ================= */}
          <DataTable
            title="Student Course Enrollment"
            columns={studentColumns}
            data={studentAudit}
            searchable
            pagination
            pageSize={10}
          />
        </>
      )}
    </div>
  );
}
