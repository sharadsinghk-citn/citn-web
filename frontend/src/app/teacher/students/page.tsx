"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Filter, User, Mail, Phone, MapPin } from "lucide-react";

interface Student {
  StudentId: number;
  StudentFirstName: string;
  StudentLastName: string;
  RegistrationNumber: string;
  AssignedOn: string;
  Active: number;
  EmailId?: string;
  ContactNo?: string;
}

export default function TeacherStudentsPage() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/teacher/mycourse/students", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setStudents(data.students || []);
      })
      .finally(() => setLoading(false));
  }, []);

  const filteredStudents = students.filter(student =>
    student.StudentFirstName.toLowerCase().includes(search.toLowerCase()) ||
    student.StudentLastName.toLowerCase().includes(search.toLowerCase()) ||
    student.RegistrationNumber.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Students</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage and view all your students
          </p>
        </div>
        <div className="text-sm text-gray-500">
          {students.length} total students
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-xl shadow-sm border p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <input
              type="text"
              placeholder="Search students by name or registration number..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 pr-4 py-2.5 border rounded-lg w-full focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <button className="px-4 py-2.5 border rounded-lg hover:bg-gray-50 flex items-center gap-2">
            <Filter size={18} />
            Filter
          </button>
        </div>
      </div>

      {/* Students Grid */}
      {filteredStudents.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
          <User className="h-12 w-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-500">No students found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStudents.map((student) => (
            <div
              key={student.StudentId}
              className="bg-white rounded-xl shadow-sm border p-5 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start gap-4">
                <div className="h-12 w-12 rounded-full bg-blue-100 flex items-center justify-center">
                  <User className="h-6 w-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900">
                    {student.StudentFirstName} {student.StudentLastName}
                  </h3>
                  <p className="text-sm text-gray-500 mb-2">
                    {student.RegistrationNumber}
                  </p>
                  
                  <div className="space-y-1 text-sm">
                    {student.EmailId && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Mail className="h-3 w-3" />
                        <span className="truncate">{student.EmailId}</span>
                      </div>
                    )}
                    {student.ContactNo && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Phone className="h-3 w-3" />
                        <span>{student.ContactNo}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between mt-4 pt-4 border-t">
                <div className="text-xs text-gray-500">
                  Joined {new Date(student.AssignedOn).toLocaleDateString()}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      router.push(`/teacher/students/${student.StudentId}`)
                    }
                    className="px-3 py-1.5 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100"
                  >
                    View Profile
                  </button>
                  <button
                    onClick={() =>
                      router.push(`/teacher/attendance?studentId=${student.StudentId}`)
                    }
                    className="px-3 py-1.5 text-sm border rounded-lg hover:bg-gray-50"
                  >
                    Attendance
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}