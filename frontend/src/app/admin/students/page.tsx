"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import DataTable from "@/components/admin/DataTable";
import { Plus, UserPlus, Award } from "lucide-react";
import UpdateStudentPopup from "@/components/admin/UpdateStudentPopup";


type Student = {
  StudentId: number;
  StudentFirstName: string;
  StudentLastName?: string | null;
  RegistrationNumber: string;
  ContactNo?: string;
  Active: number | null;
  CourseNames?: string | null;
};

export default function StudentsPage() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedStudent, setSelectedStudent] = useState<any | null>(null);
  const [showUpdatePopup, setShowUpdatePopup] = useState(false);

  

  /* ================= FETCH STUDENTS ================= */

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const res = await fetch("/api/admin/students", {
        cache: "no-store",
      });

      const data = await res.json();

      // ✅ Normalize backend response
      if (Array.isArray(data)) {
        setStudents(data);
      } else if (Array.isArray(data.recordset)) {
        setStudents(data.recordset);
      } else if (Array.isArray(data.data)) {
        setStudents(data.data);
      } else {
        console.error("Unexpected students response:", data);
        setStudents([]);
      }
    } catch (err) {
      console.error("Failed to fetch students:", err);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
  if (showUpdatePopup) {
    document.body.style.overflow = "hidden";
  } else {
    document.body.style.overflow = "auto";
  }

  return () => {
    document.body.style.overflow = "auto";
  };
}, [showUpdatePopup]);

function smartMatch(student: Student, query: string) {
  if (!query) return true;

  const q = query.toLowerCase();

  const reg = student.RegistrationNumber.toLowerCase();
  const cleanReg = reg.replaceAll("/", " ");

  return (
    reg.includes(q) ||
    cleanReg.includes(q) ||
    student.StudentFirstName.toLowerCase().includes(q) ||
    (student.StudentLastName || "").toLowerCase().includes(q)
  );
}


  /* ================= ACTION HANDLERS ================= */

  const handleView = (student: Student) => {
    router.push(`/admin/students/${student.StudentId}`);
  };

const handleEdit = async (student: Student) => {
  try {
    const res = await fetch(`/api/student/${student.StudentId}`, {
      cache: "no-store",
    });
    const data = await res.json();

    setSelectedStudent(data);
    setShowUpdatePopup(true);
  } catch (err) {
    console.error("Failed to load student:", err);
  }
};


  const handleDelete = async (student: Student) => {
    if (!confirm(`Delete student "${student.StudentFirstName}"?`)) return;

    try {
      await fetch(`/api/admin/student/${student.StudentId}`, {
        method: "DELETE",
      });
      fetchStudents();
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  /* ================= TABLE COLUMNS ================= */

  const columns = [
    { header: "ID", accessor: "StudentId" },

    {
      header: "Name",
      accessor: "StudentFirstName",
      cell: (value: string, row: Student) => (
        <div>
          <p className="font-medium">
            {value} {row.StudentLastName || ""}
          </p>
          <p className="text-xs text-gray-500">
            {row.RegistrationNumber}
          </p>
        </div>
      ),
    },

    {
      header: "Phone",
      accessor: "ContactNo",
      cell: (value?: string) =>
        value ? value : <span className="text-gray-400">—</span>,
    },

    {
      header: "Course(s)",
      accessor: "CourseNames",
      cell: (value?: string) =>
        value ? (
          <span className="text-sm text-gray-800">{value}</span>
        ) : (
          <span className="text-xs text-gray-400">Not Assigned</span>
        ),
    },

    {
      header: "Status",
      accessor: "Active",
      cell: (value: number | null) => (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium ${
            value === 1
              ? "bg-green-100 text-green-800"
              : "bg-gray-100 text-gray-700"
          }`}
        >
          {value === 1 ? "Active" : "Inactive"}
        </span>
      ),
    },
  ];
const filteredStudents = students.filter(s =>
  smartMatch(s, searchTerm)
);
  /* ================= STATS ================= */

  const totalStudents = students.length;
  const activeStudents = students.filter(s => s.Active === 1).length;
  const withCourse = students.filter(s => s.CourseNames).length;
  const withoutCourse = students.filter(s => !s.CourseNames).length;

  /* ================= UI ================= */

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Students</h1>
          <p className="text-gray-600">Manage all registered students</p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => router.push("/admin/students/add")}
            className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
          >
            <Plus size={16} />
            Add Student
          </button>

          <button
            onClick={() => router.push("/admin/students/assign-course")}
            className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50"
          >
            <UserPlus size={16} />
            Assign Course
          </button>

          <button
            onClick={() => router.push("/admin/marks")}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Award size={16} />
            Manage Marks
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Students" value={totalStudents} />
        <StatCard label="Active" value={activeStudents} />
        <StatCard label="With Course" value={withCourse} />
        <StatCard label="Without Course" value={withoutCourse} />
      </div>
 
      {/* Table */}
      <DataTable
        title="All Students"
        columns={columns}
       data={filteredStudents}
        loading={loading}
        onView={handleView}
        onEdit={handleEdit}
        onDelete={handleDelete}
        pagination
        pageSize={10}
      />
      {showUpdatePopup && selectedStudent && (
  <UpdateStudentPopup
    student={selectedStudent}
    onClose={() => {
      setShowUpdatePopup(false);
      setSelectedStudent(null);
    }}
    onSuccess={() => {
      fetchStudents(); // 🔁 refresh table
    }}
  />
)}

    </div>
  );
}

/* ================= SMALL STAT CARD ================= */

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white rounded-lg border p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
    </div>
  );
}
