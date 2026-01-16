"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import DataTable from "@/components/admin/DataTable";
import { Plus, Upload } from "lucide-react";
import EditCourseModal from "@/components/admin/EditCourseModal";

export default function CoursesPage() {
  const router = useRouter();

  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editCourse, setEditCourse] = useState<any>(null);

  /* ✅ FILTER STATES */
  const [statusFilter, setStatusFilter] = useState("all"); // all | active | inactive
  const [onWebFilter, setOnWebFilter] = useState("all"); // all | yes | no

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const res = await fetch("/api/admin/courses");
      const data = await res.json();
      setCourses(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  /* ================= FILTER LOGIC ================= */

  const filteredCourses = useMemo(() => {
    return courses.filter((course) => {
      const isActive = course.Active === 1 || course.Active === true;
      const isOnWeb = course.OnWeb === 1 || course.OnWeb === true;

      const statusOk =
        statusFilter === "all" ||
        (statusFilter === "active" && isActive) ||
        (statusFilter === "inactive" && !isActive);

      const webOk =
        onWebFilter === "all" ||
        (onWebFilter === "yes" && isOnWeb) ||
        (onWebFilter === "no" && !isOnWeb);

      return statusOk && webOk;
    });
  }, [courses, statusFilter, onWebFilter]);

  /* ================= ACTIONS ================= */

  const handleDelete = async (course: any) => {
    if (!confirm(`Delete course "${course.CourseName}"?`)) return;

    await fetch(`/api/admin/courses/${course.CourseId}`, {
      method: "DELETE",
    });

    fetchCourses();
  };

  const handleEdit = (course: any) => setEditCourse(course);

  const handleView = (course: any) =>
    router.push(`/admin/courses/${course.CourseId}`);

  /* ================= TABLE ================= */

  const columns = [
    { header: "ID", accessor: "CourseId" },
    { header: "Course Name", accessor: "CourseName" },
    {
      header: "Fees",
      accessor: "CourseFees",
      cell: (v: number) => `₹${v?.toLocaleString()}`,
    },
    { header: "Duration", accessor: "CourseDuration" },
    {
      header: "Status",
      accessor: "Active",
      cell: (v: boolean | number) => {
        const isActive = v === 1 || v === true;
        return (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              isActive
                ? "bg-green-100 text-green-800"
                : "bg-gray-100 text-gray-800"
            }`}
          >
            {isActive ? "Active" : "Inactive"}
          </span>
        );
      },
    },
    {
      header: "On Web",
      accessor: "OnWeb",
      cell: (v: boolean | number) => {
        const isOnWeb = v === 1 || v === true;
        return (
          <span
            className={`px-2 py-1 rounded-full text-xs font-medium ${
              isOnWeb
                ? "bg-blue-100 text-blue-800"
                : "bg-gray-100 text-gray-800"
            }`}
          >
            {isOnWeb ? "Yes" : "No"}
          </span>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Courses</h1>
          <p className="text-gray-600">Manage all courses</p>
        </div>

        <button
          onClick={() => router.push("/admin/courses/add")}
          className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg"
        >
          <Plus size={16} /> Add Course
        </button>
      </div>

      {/* 🔍 FILTERS (BETTER UI) */}
      <div className="bg-white border rounded-xl p-4 flex flex-wrap gap-4">
        <FilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { label: "All", value: "all" },
            { label: "Active", value: "active" },
            { label: "Inactive", value: "inactive" },
          ]}
        />

        <FilterSelect
          label="On Web"
          value={onWebFilter}
          onChange={setOnWebFilter}
          options={[
            { label: "All", value: "all" },
            { label: "Yes", value: "yes" },
            { label: "No", value: "no" },
          ]}
        />
      </div>

      {/* TABLE */}
      <DataTable
        title="All Courses"
        columns={columns}
        data={filteredCourses}
        onView={handleView}
        onEdit={handleEdit}
        onDelete={handleDelete}
        searchable
        pagination
        pageSize={10}
      />

      {/* EDIT MODAL */}
      {editCourse && (
        <EditCourseModal
          course={editCourse}
          onClose={() => setEditCourse(null)}
          onSaved={fetchCourses}
        />
      )}
    </div>
  );
}

/* ================= FILTER SELECT COMPONENT ================= */

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: any) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="border rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gray-900"
      >
        {options.map((opt: any) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
