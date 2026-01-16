"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Loader2 } from "lucide-react";
import { toast } from "react-toastify";

export default function AssignCoursePage() {
  const router = useRouter();

  const [teachers, setTeachers] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    employeeId: "",
    courseId: "",
  });

  useEffect(() => {
    fetchTeachers();
    fetchCourses();
  }, []);

  /* ================= FETCH TEACHERS ================= */
  const fetchTeachers = async () => {
    try {
      const res = await fetch("/api/admin/employees");
      const data = await res.json();
      setTeachers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load faculty list");
      setTeachers([]);
    }
  };

  /* ================= FETCH COURSES ================= */
  const fetchCourses = async () => {
    try {
      const res = await fetch("/api/admin/courses");
      const data = await res.json();
      setCourses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load courses");
      setCourses([]);
    }
  };

  /* ================= SUBMIT ================= */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.employeeId || !formData.courseId) {
      toast.warn("Please select both faculty and course");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/admin/teachers/assign-course", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: Number(formData.employeeId),
          courseId: Number(formData.courseId),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.message || "Assignment failed");
        return;
      }

      toast.success("Course assigned to faculty successfully 🎉");
      setFormData({ employeeId: "", courseId: "" });

    } catch (err) {
      console.error(err);
      toast.error("Server error while assigning course");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* HEADER */}
      <div>
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-600 hover:text-black mb-2"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <h1 className="text-2xl font-bold">Assign Course to Faculty</h1>
        <p className="text-gray-600">
          One faculty can be assigned multiple courses
        </p>
      </div>

      {/* FORM */}
      <div className="bg-white border rounded-xl p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* FACULTY */}
            <div>
              <label className="block text-sm font-medium mb-1">
                Select Faculty
              </label>
              <select
                value={formData.employeeId}
                onChange={(e) =>
                  setFormData({ ...formData, employeeId: e.target.value })
                }
                className="w-full border rounded-lg px-3 py-2"
                required
              >
                <option value="">Choose faculty</option>
                {teachers.map((t) => (
                  <option key={t.EmployeeId} value={t.EmployeeId}>
                    {t.EmployeeName} (ID: {t.EmployeeId})
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Total faculty: {teachers.length}
              </p>
            </div>

            {/* COURSE */}
            <div>
              <label className="block text-sm font-medium mb-1">
                Select Course
              </label>
              <select
                value={formData.courseId}
                onChange={(e) =>
                  setFormData({ ...formData, courseId: e.target.value })
                }
                className="w-full border rounded-lg px-3 py-2"
                required
              >
                <option value="">Choose course</option>
                {courses.map((c) => (
                  <option key={c.CourseId} value={c.CourseId}>
                    {c.CourseName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ACTIONS */}
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-4 py-2 border rounded-lg"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Assigning...
                </>
              ) : (
                <>
                  <Check size={16} />
                  Assign Course
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
