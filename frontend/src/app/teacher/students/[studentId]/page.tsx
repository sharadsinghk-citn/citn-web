"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  User,
  Calendar,
  Award,
  BookOpen,
  Mail,
  Phone,
  MapPin,
  ArrowLeft,
  BarChart3,
  FileText,
} from "lucide-react";
import Link from "next/link";

interface Student {
  StudentId: number;
  StudentFirstName: string;
  StudentLastName: string;
  RegistrationNumber: string;
  Gender: string;
  ContactNo: string;
  EmailId?: string;
  Address: string;
  ProfileImage?: string;
}

interface Attendance {
  AttendanceId: number;
  AttendanceDate: string;
  CourseName: string;
  Checked: boolean;
  CheckInTime?: string;
  CheckOutTime?: string;
}

interface Mark {
  ExamName: string;
  CourseName: string;
  TheoryObtainMarks: number;
  PracticaObtainMarks: number;
  AssignmentObtainMarks: number;
  VivaObtainMarks: number;
  Percentage: string;
  Grade: string;
  CheckedBy: string;
}

export default function TeacherViewStudentPage() {
  const params = useParams();
  const router = useRouter();
  const studentId = params.studentId as string;

  const [student, setStudent] = useState<Student | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");

  useEffect(() => {
    if (!studentId) return;

    Promise.all([
      fetch(`/api/student/${studentId}`).then(r => r.json()),
      fetch(`/api/student/${studentId}/attendance`).then(r => r.json()),
      fetch(`/api/student/${studentId}/marks`).then(r => r.json()),
    ])
      .then(([studentData, attendanceData, marksData]) => {
        setStudent(studentData);
        setAttendance(attendanceData || []);
        setMarks(marksData || []);
      })
      .finally(() => setLoading(false));
  }, [studentId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="text-center py-12">
        <User className="h-12 w-12 text-gray-400 mx-auto mb-3" />
        <p className="text-gray-500">Student not found</p>
        <button
          onClick={() => router.back()}
          className="mt-4 px-4 py-2 border rounded-lg hover:bg-gray-50"
        >
          Go Back
        </button>
      </div>
    );
  }

  const attendancePercent =
    attendance.length === 0
      ? 0
      : Math.round(
          (attendance.filter(a => a.Checked).length /
            attendance.length) *
            100
        );

  const averageMarks =
    marks.length === 0
      ? 0
      : Math.round(
          marks.reduce(
            (s, m) => s + Number(m.Percentage || 0),
            0
          ) / marks.length
        );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Student Profile
            </h1>
            <p className="text-sm text-gray-500">
              Detailed view of student information and performance
            </p>
          </div>
        </div>
        
        <div className="flex gap-2">
          <Link
            href={`/teacher/attendance?studentId=${studentId}`}
            className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-2"
          >
            <Calendar size={16} />
            Mark Attendance
          </Link>
          <Link
            href={`/teacher/marks?studentId=${studentId}`}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
          >
            <Award size={16} />
            Add Marks
          </Link>
        </div>
      </div>

      {/* Student Profile Card */}
      <div className="bg-white rounded-xl shadow-sm border">
        <div className="p-6 flex flex-col sm:flex-row items-center sm:items-start gap-6">
          {/* Profile Image */}
          <div className="h-32 w-32 rounded-full bg-blue-100 overflow-hidden flex items-center justify-center">
            {student.ProfileImage ? (
              <img
                src={student.ProfileImage}
                alt="Profile"
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="h-16 w-16 text-blue-600" />
            )}
          </div>

          {/* Student Info */}
          <div className="flex-1">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  {student.StudentFirstName} {student.StudentLastName}
                </h2>
                <p className="text-gray-600 mt-1">{student.RegistrationNumber}</p>
                
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center gap-2 text-gray-600">
                    <Mail className="h-4 w-4" />
                    <span>{student.EmailId || "Not provided"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <Phone className="h-4 w-4" />
                    <span>{student.ContactNo}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <User className="h-4 w-4" />
                    <span>{student.Gender}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-600">
                    <MapPin className="h-4 w-4" />
                    <span className="truncate">{student.Address}</span>
                  </div>
                </div>
              </div>

              {/* Quick Stats */}
              <div className="flex flex-col gap-3">
                <div className="px-4 py-2 bg-blue-50 rounded-lg">
                  <div className="text-xs text-blue-600">Attendance</div>
                  <div className="text-xl font-bold">{attendancePercent}%</div>
                </div>
                <div className="px-4 py-2 bg-green-50 rounded-lg">
                  <div className="text-xs text-green-600">Avg Marks</div>
                  <div className="text-xl font-bold">{averageMarks}%</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-t">
          <div className="flex overflow-x-auto">
            {["overview", "attendance", "marks", "assignments"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-6 py-3 text-sm font-medium whitespace-nowrap border-b-2 ${
                  activeTab === tab
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-500 hover:text-gray-700"
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <StatCard
                  icon={BookOpen}
                  label="Courses Enrolled"
                  value={marks.length || 0}
                />
                <StatCard
                  icon={Calendar}
                  label="Attendance Rate"
                  value={`${attendancePercent}%`}
                />
                <StatCard
                  icon={Award}
                  label="Average Score"
                  value={`${averageMarks}%`}
                />
              </div>

              <div>
                <h3 className="font-semibold text-gray-900 mb-4">Recent Activity</h3>
                <div className="space-y-3">
                  {marks.slice(0, 3).map((mark, index) => (
                    <div key={index} className="p-3 border rounded-lg">
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-medium">{mark.ExamName}</div>
                          <div className="text-sm text-gray-500">{mark.CourseName}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold">{mark.Percentage}%</div>
                          <div className="text-sm text-gray-500">Grade: {mark.Grade || "—"}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "attendance" && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Attendance History</h3>
                <div className="text-sm text-gray-500">
                  {attendance.filter(a => a.Checked).length} of {attendance.length} days present
                </div>
              </div>
              
              {attendance.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No attendance records found
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-left">Course</th>
                        <th className="px-3 py-2 text-left">Status</th>
                        <th className="px-3 py-2 text-left">Check In</th>
                        <th className="px-3 py-2 text-left">Check Out</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {attendance.map(a => (
                        <tr key={a.AttendanceId}>
                          <td className="px-3 py-2">
                            {new Date(a.AttendanceDate).toLocaleDateString()}
                          </td>
                          <td className="px-3 py-2">{a.CourseName}</td>
                          <td className="px-3 py-2">
                            <span className={`px-2 py-1 rounded text-xs ${
                              a.Checked
                                ? "bg-green-50 text-green-700"
                                : "bg-red-50 text-red-700"
                            }`}>
                              {a.Checked ? "Present" : "Absent"}
                            </span>
                          </td>
                          <td className="px-3 py-2">{a.CheckInTime || "—"}</td>
                          <td className="px-3 py-2">{a.CheckOutTime || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === "marks" && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900">Academic Performance</h3>
                <div className="text-sm text-gray-500">
                  Average: {averageMarks}%
                </div>
              </div>
              
              {marks.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No marks available
                </div>
              ) : (
                <div className="space-y-4">
                  {marks.map((m, i) => (
                    <div key={i} className="border rounded-lg p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <h4 className="font-semibold">{m.ExamName}</h4>
                          <p className="text-sm text-gray-500">{m.CourseName}</p>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-bold">{m.Percentage}%</div>
                          <div className="text-sm text-gray-500">Grade: {m.Grade || "—"}</div>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 text-sm">
                        <div className="p-2 bg-gray-50 rounded">
                          <div className="text-gray-500">Theory</div>
                          <div className="font-medium">{m.TheoryObtainMarks}</div>
                        </div>
                        <div className="p-2 bg-gray-50 rounded">
                          <div className="text-gray-500">Practical</div>
                          <div className="font-medium">{m.PracticaObtainMarks}</div>
                        </div>
                        <div className="p-2 bg-gray-50 rounded">
                          <div className="text-gray-500">Assignment</div>
                          <div className="font-medium">{m.AssignmentObtainMarks}</div>
                        </div>
                        <div className="p-2 bg-gray-50 rounded">
                          <div className="text-gray-500">Viva</div>
                          <div className="font-medium">{m.VivaObtainMarks}</div>
                        </div>
                      </div>
                      
                      <div className="mt-3 text-xs text-gray-500">
                        Checked by: {m.CheckedBy}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: any;
  label: string;
  value: string | number;
}) {
  return (
    <div className="bg-white border rounded-lg p-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
          <Icon className="h-5 w-5 text-blue-600" />
        </div>
        <div>
          <div className="text-2xl font-bold">{value}</div>
          <div className="text-sm text-gray-500">{label}</div>
        </div>
      </div>
    </div>
  );
}