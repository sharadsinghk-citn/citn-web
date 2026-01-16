"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Eye,
  Edit,
  Trash2,
  Key,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import UpdateTeacherPopup from "@/components/admin/UpdateTeacherPopup";

interface Teacher {
  EmployeeId: number;
  EmployeeName: string;
  EmpCode: string;
  MobileNo: string;
  EmailId: string;
  Active: number;
  UserId?: number;
}

interface TeacherProfile {
  EmployeeId: number;
  EmpCode: string;
  EmployeeName: string;
  DOJ: string;
  FathersName: string;
  Gender: string;
  PostType: string;
  Salary: number;
  Married: boolean;
  PresentAddress: string;
  PermanentAddress: string;
  MobileNo: string;
  EmailId: string;
  EducationQualification: string;
  ProfessionalQualification: string;
  TotalExperience: string;
  ReferenceBy: string;
  LastWorkingPlace: string;
  ProfileImage: string | null;
  DocumentImage: string | null;
  Active: boolean;
}

export default function TeachersPage() {
  const router = useRouter();

  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // 🔥 POPUP STATE
  const [selectedTeacher, setSelectedTeacher] =
    useState<TeacherProfile | null>(null);
  const [showEditPopup, setShowEditPopup] = useState(false);

  const pageSize = 10;

  /* ================= FETCH TEACHERS ================= */
  const fetchTeachers = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/employees");
      const data = await res.json();
      setTeachers(Array.isArray(data) ? data : []);
    } catch {
      alert("Failed to load teachers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTeachers();
  }, []);

  /* ================= FETCH SINGLE TEACHER ================= */
  const openEditPopup = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/teachers/${id}`);
      const data = await res.json();

      setSelectedTeacher(data);
      setShowEditPopup(true);
    } catch {
      alert("Failed to load teacher details");
    }
  };

  /* ================= SEARCH ================= */
  const filtered = useMemo(() => {
    if (!search) return teachers;
    const q = search.toLowerCase();
    return teachers.filter(
      (t) =>
        t.EmployeeName?.toLowerCase().includes(q) ||
        t.EmpCode?.toLowerCase().includes(q) ||
        t.EmailId?.toLowerCase().includes(q)
    );
  }, [teachers, search]);

  /* ================= PAGINATION ================= */
  const totalPages = Math.ceil(filtered.length / pageSize);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  /* ================= ACTIONS ================= */
  const deleteTeacher = async (id: number, name: string) => {
    if (!confirm(`Delete ${name}?`)) return;
    await fetch(`/api/admin/employees/${id}`, { method: "DELETE" });
    fetchTeachers();
  };

  const resetPassword = async (userId?: number, name?: string) => {
    if (!userId) return alert("User account not found");
    const pwd = prompt(`Enter new password for ${name}`);
    if (!pwd) return;

    await fetch(`/api/admin/reset-password/${userId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newPassword: pwd }),
    });

    alert("Password reset successful");
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold">Teachers</h1>
          <p className="text-gray-600">
            {loading ? "Loading..." : `${filtered.length} teachers`}
          </p>
        </div>

        <button
          onClick={() => router.push("/admin/teachers/add")}
          className="flex items-center gap-2 px-4 py-2 bg-black text-white rounded-lg"
        >
          <Plus size={16} /> Add Teacher
        </button>
      </div>

      {/* SEARCH */}
      <div className="bg-white p-4 rounded-lg border">
        <div className="relative max-w-md">
          <Search className="absolute left-3 mt-3 text-gray-400" size={16} />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, code, email..."
            className="pl-10 pr-3 py-2 w-full border rounded-lg"
          />
        </div>
      </div>

      {/* TABLE */}
      <div className="bg-white border rounded-lg overflow-hidden">
        {loading ? (
          <p className="p-6 text-center text-gray-500">Loading...</p>
        ) : paginated.length === 0 ? (
          <p className="p-6 text-center text-gray-500">No teachers found</p>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 text-xs text-gray-600">
              <tr>
                <th className="px-4 py-3 text-left">ID</th>
                <th className="px-4 py-3 text-left">Name</th>
                <th className="px-4 py-3 text-left">Code</th>
                <th className="px-4 py-3 text-left">Contact</th>
                <th className="px-4 py-3 text-left">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y">
              {paginated.map((t) => (
                <tr key={t.EmployeeId} className="hover:bg-gray-50">
                  <td className="px-4 py-3">{t.EmployeeId}</td>
                  <td className="px-4 py-3 font-medium">{t.EmployeeName}</td>
                  <td className="px-4 py-3">{t.EmpCode}</td>
                  <td className="px-4 py-3 text-sm">
                    <div>{t.EmailId || "—"}</div>
                    <div className="text-gray-500">{t.MobileNo || "—"}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          router.push(`/admin/teachers/${t.EmployeeId}/view`)
                        }
                        className="p-1 border rounded hover:bg-gray-100"
                      >
                        <Eye size={14} />
                      </button>

                      {/* ✅ EDIT POPUP BUTTON */}
                      <button
                        onClick={() => openEditPopup(t.EmployeeId)}
                        className="p-1 border rounded hover:bg-gray-100"
                      >
                        <Edit size={14} />
                      </button>

                      <button
                        onClick={() => resetPassword(t.UserId, t.EmployeeName)}
                        className="p-1 border rounded hover:bg-gray-100"
                      >
                        <Key size={14} />
                      </button>

                      <button
                        onClick={() =>
                          deleteTeacher(t.EmployeeId, t.EmployeeName)
                        }
                        className="p-1 border rounded hover:bg-red-50 text-red-600"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* PAGINATION */}
      {totalPages > 1 && (
        <div className="flex justify-end gap-2">
          <button
            disabled={page === 1}
            onClick={() => setPage((p) => p - 1)}
            className="p-2 border rounded disabled:opacity-50"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="px-3 py-2 text-sm">
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page === totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="p-2 border rounded disabled:opacity-50"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* ✅ UPDATE POPUP */}
      {showEditPopup && selectedTeacher && (
        <UpdateTeacherPopup
          teacher={selectedTeacher}
          onClose={() => setShowEditPopup(false)}
          onSuccess={() => {
            setShowEditPopup(false);
            fetchTeachers();
          }}
        />
      )}
    </div>
  );
}
