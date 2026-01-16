"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import {
  ArrowLeft,
  Check,
  Loader2,
  Search,
  User,
  BookOpen,
} from "lucide-react";
import Image from "next/image";

interface Student {
  StudentId: number;
  StudentFirstName: string | null;
  StudentLastName: string | null;
  RegistrationNumber: string | null;
  Gender: string | null;
  ContactNo: string | null;
  ProfileImage: string | null;
}


interface Course {
  CourseId: number;
  CourseName: string;
  CourseFees: number;
  CourseDuration: number;
  Active: number;
}

export default function AssignCourseToStudentPage() {
  const router = useRouter();
  
  const [students, setStudents] = useState<Student[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [allCourses, setAllCourses] = useState<Course[]>([]);
const [studentCourses, setStudentCourses] = useState<Course[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<string>("");

  useEffect(() => {
    fetchStudents();
    fetchCourses();
  }, []);

useEffect(() => {
  if (!searchTerm) {
    setFilteredStudents([]);
    return;
  }

  const term = searchTerm.toLowerCase();

  const filtered = students.filter((student) => {
    const firstName = student.StudentFirstName?.toLowerCase() || "";
    const lastName = student.StudentLastName?.toLowerCase() || "";
    const regNo = student.RegistrationNumber?.toLowerCase() || "";
    const contact = student.ContactNo || "";

    return (
      firstName.includes(term) ||
      lastName.includes(term) ||
      regNo.includes(term) ||
      contact.includes(searchTerm)
    );
  });

  setFilteredStudents(filtered);
}, [searchTerm, students]);


  const fetchStudents = async () => {
    try {
      const response = await fetch("/api/admin/students");
      if (response.ok) {
        const data = await response.json();
        setStudents(data);
      } else {
        toast.error("Failed to load students");
      }
    } catch (error) {
      console.error("Error fetching students:", error);
      toast.error("Failed to load students");
    }
  };

const fetchCourses = async () => {
  try {
    const res = await fetch("/api/admin/courses");
    const data = await res.json();
    setAllCourses(Array.isArray(data) ? data : []);
  } catch {
    toast.error("Failed to load courses");
    setAllCourses([]);
  }
};


const fetchStudentCourses = async (studentId: number) => {
  try {
    const res = await fetch(`/api/student/courses/${studentId}`);
    const data = await res.json();
    setStudentCourses(Array.isArray(data) ? data : []);
  } catch {
    setStudentCourses([]);
  }
};


  const handleSelectStudent = async (student: Student) => {
    setSelectedStudent(student);
    setSearchTerm("");
    setFilteredStudents([]);
    await fetchStudentCourses(student.StudentId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedStudent || !selectedCourse) {
      toast.warn("Please select both student and course");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/admin/student/assign-course", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          studentId: selectedStudent.StudentId,
          courseId: parseInt(selectedCourse),
        }),
      });

      const data = await response.json();

      if (response.ok) {
        toast.success(`Course assigned to ${selectedStudent.StudentFirstName} ${selectedStudent.StudentLastName} successfully!`);
        setSelectedCourse("");
        fetchStudentCourses(selectedStudent.StudentId);
      } else {
        toast.error(`Error: ${data.message || "Failed to assign course"}`);
      }
    } catch (error) {
      console.error("Error assigning course:", error);
      toast.error("Failed to assign course. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const removeCourse = async (courseId: number) => {
  if (!selectedStudent) return;

  try {
    const res = await fetch(
      `/api/admin/student-course/remove/${selectedStudent.StudentId}/${courseId}`,
      {
        method: "DELETE",
      }
    );

    const data = await res.json();

    if (res.ok) {
      toast.success("Course removed successfully");
      fetchStudentCourses(selectedStudent.StudentId);
    } else {
      toast.error(data.message || "Failed to remove course");
    }
  } catch (err) {
    toast.error("Server error while removing course");
  }
};


  return (
    <div className="max-w-6xl mx-auto p-6">
      <ToastContainer position="top-right" autoClose={5000} />
      
      <div className="mb-6">
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
        >
          <ArrowLeft size={16} /> Back to Students
        </button>
        <h1 className="text-2xl font-bold text-gray-900">Assign Course to Student</h1>
        <p className="text-gray-600">Assign multiple courses to a student, one at a time</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Student Selection */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <User size={18} /> Search Student
            </h2>
            
            <div className="relative mb-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name, registration number, or phone"
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              {searchTerm && filteredStudents.length > 0 && (
                <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                  {filteredStudents.map((student) => (
                    <div
                      key={student.StudentId}
                      onClick={() => handleSelectStudent(student)}
                      className="p-3 hover:bg-gray-50 cursor-pointer border-b last:border-b-0"
                    >
                      <div className="flex items-center gap-3">
                        {student.ProfileImage ? (
                          <div className="relative w-10 h-10 rounded-full overflow-hidden">
                            <Image
                              src={`/api/student/${student.StudentId}/photo`}
                              alt={student.StudentFirstName ?? ""}
                              fill
                              className="object-cover"
                            />
                          </div>
                        ) : (
                          <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                            <User size={20} className="text-gray-500" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-gray-900">
                            {student.StudentFirstName} {student.StudentLastName}
                          </p>
                          <p className="text-sm text-gray-600">
                            {student.RegistrationNumber} • {student.ContactNo}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedStudent && (
              <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-center gap-3 mb-3">
                  {selectedStudent.ProfileImage ? (
                      <div className="relative w-12 h-12 rounded-full overflow-hidden">
                      <Image
                        src={`/api/student/${selectedStudent.StudentId}/photo`}
                        alt={selectedStudent.StudentFirstName ?? ""}
                        fill
                        className="object-cover"
                      />
                    </div>
                  ) : (
                    <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center">
                      <User size={24} className="text-gray-500" />
                    </div>
                  )}
                  <div>
                    <h3 className="font-bold text-gray-900">
                      {selectedStudent.StudentFirstName} {selectedStudent.StudentLastName}
                    </h3>
                    <p className="text-sm text-gray-600">{selectedStudent.RegistrationNumber}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-gray-500">Gender:</span>
                    <span className="ml-2 font-medium">{selectedStudent.Gender}</span>
                  </div>
                  <div>
                    <span className="text-gray-500">Phone:</span>
                    <span className="ml-2 font-medium">{selectedStudent.ContactNo}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Student's Current Courses */}
          {selectedStudent && studentCourses.length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <BookOpen size={18} /> Current Courses
              </h2>
              <div className="space-y-3">
                {studentCourses.map((course) => (
                  <div
                    key={course.CourseId}
                    className="flex justify-between items-center p-3 bg-gray-50 rounded-lg"
                  >
                    <div>
                      <p className="font-medium text-gray-900">{course.CourseName}</p>
                      <p className="text-sm text-gray-600">
                        Duration: {course.CourseDuration} months
                      </p>
                    </div>
                    <button
                      onClick={() => removeCourse(course.CourseId)}
                      className="text-red-600 hover:text-red-800 text-sm font-medium"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column - Course Assignment */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="font-semibold text-gray-900 mb-6">Assign New Course</h2>
            
            {!selectedStudent ? (
              <div className="text-center py-12">
                <User size={48} className="mx-auto text-gray-400 mb-4" />
                <p className="text-gray-600">Select a student to assign courses</p>
                <p className="text-sm text-gray-500 mt-2">
                  Search for a student using the search box on the left
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Course *
                  </label>
<select
  value={selectedCourse}
  onChange={(e) => setSelectedCourse(e.target.value)}
  required
>
  <option value="">Choose course</option>

  {allCourses
    .filter(
      c => !studentCourses.some(sc => sc.CourseId === c.CourseId)
    )
    .map(c => (
      <option key={c.CourseId} value={c.CourseId}>
        {c.CourseName}
      </option>
    ))}
</select>

                  <p className="text-sm text-gray-500 mt-2">
                    Available courses: {courses.length - studentCourses.length} of {courses.length}
                  </p>
                </div>

                {selectedCourse && (
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                    <h4 className="font-medium text-blue-800 mb-2">Course Details</h4>
                    {(() => {
const course = allCourses.find(
  c => c.CourseId.toString() === selectedCourse
);
                      return course ? (
                        <div className="space-y-2">
                          <p><span className="font-medium">Name:</span> {course.CourseName}</p>
                          <p><span className="font-medium">Fees:</span> ₹{course.CourseFees}</p>
                          <p><span className="font-medium">Duration:</span> {course.CourseDuration} months</p>
                        </div>
                      ) : null;
                    })()}
                  </div>
                )}

                <div className="flex justify-end gap-4 pt-6 border-t">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStudent(null);
                      setSelectedCourse("");
                      setStudentCourses([]);
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    disabled={loading}
                  >
                    Clear Selection
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !selectedCourse}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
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
            )}
          </div>

          {/* Instructions */}
          <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h4 className="font-medium text-yellow-800 mb-2">Instructions:</h4>
            <ul className="text-sm text-yellow-700 space-y-1">
              <li>• Search and select a student using the search box</li>
              <li>• View the student's current courses on the left</li>
              <li>• Select a course from the dropdown to assign</li>
              <li>• One course can be assigned at a time</li>
              <li>• To remove a course, click the "Remove" button next to it</li>
              <li>• Students can be assigned multiple courses</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}