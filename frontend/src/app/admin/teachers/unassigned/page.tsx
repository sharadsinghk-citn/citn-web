"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, UserCog, Mail, Phone } from "lucide-react";

export default function UnassignedTeachersPage() {
  const router = useRouter();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUnassignedTeachers();
  }, []);

  const fetchUnassignedTeachers = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/admin/faculty/no-course");
      const data = await response.json();
      setTeachers(data.faculty || []);
    } catch (error) {
      console.error("Error fetching teachers:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-6">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft size={16} /> Back to Teachers
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Unassigned Teachers</h1>
        <p className="text-gray-600">
          Teachers without course assignments ({teachers.length} found)
        </p>
      </div>

      {loading ? (
        <div className="text-center py-8">Loading...</div>
      ) : teachers.length === 0 ? (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-center">
          <UserCog size={48} className="mx-auto text-green-500 mb-4" />
          <h3 className="text-lg font-semibold text-green-800 mb-2">
            All teachers are assigned!
          </h3>
          <p className="text-green-600">
            Every teacher has at least one course assigned.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {teachers.map((teacher: any) => (
            <div
              key={teacher.EmployeeId}
              className="bg-white rounded-lg shadow border p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <UserCog className="text-blue-600" size={24} />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {teacher.EmployeeName}
                  </h3>
                  <p className="text-sm text-gray-500">ID: {teacher.EmployeeId}</p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <Mail size={14} className="text-gray-400" />
                  <span className="text-gray-600">{teacher.EmailId || "No email"}</span>
                </div>
                
                <div className="flex items-center gap-2 text-sm">
                  <Phone size={14} className="text-gray-400" />
                  <span className="text-gray-600">{teacher.MobileNo || "No phone"}</span>
                </div>

                <div className="text-sm">
                  <span className="text-gray-500">Joined: </span>
                  <span className="text-gray-700">
                    {new Date(teacher.DOJ).toLocaleDateString()}
                  </span>
                </div>

                <div className="text-sm">
                  <span className="text-gray-500">Gender: </span>
                  <span className="text-gray-700">{teacher.Gender || "Not specified"}</span>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t">
                <button
                  onClick={() => router.push(`/admin/teachers/assign-course`)}
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
                >
                  Assign Course
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}