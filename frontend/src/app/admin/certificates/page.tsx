"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Search, FileText } from "lucide-react";
import { toast } from "react-toastify";

export default function CertificateGenerationPage() {
  const router = useRouter();

  const [students, setStudents] = useState<any[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<any[]>([]);
  const [studentCourses, setStudentCourses] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedStudent, setSelectedStudent] = useState<any>(null);

  const [formData, setFormData] = useState({
    studentId: "",
    courseId: "",
    grade: "A",
    dateOfJoining: "",
    completionDate: "", // ✅ NEW
    issueDate: new Date().toISOString().split("T")[0], // printing date
    type: "basic",
  });

  const grades = ["S", "A", "B", "C", "D", "E", "F"];

  useEffect(() => {
    fetchStudents();
  }, []);

  const fetchStudents = async () => {
    try {
      const res = await fetch("/api/admin/students");
      const data = await res.json();
      setStudents(data);
      setFilteredStudents(data);
    } catch {
      toast.error("Failed to load students");
    }
  };

  useEffect(() => {
    if (!searchQuery) {
      setFilteredStudents(students);
      return;
    }

    const q = searchQuery.toLowerCase();

    setFilteredStudents(
      students.filter((s) =>
        `${s.StudentFirstName} ${s.StudentLastName} ${s.RegistrationNumber}`
          .toLowerCase()
          .includes(q)
      )
    );
  }, [searchQuery, students]);

  const onStudentSelect = async (id: string) => {
    const student = students.find((s) => s.StudentId == id);
    setSelectedStudent(student);

    setFormData((prev) => ({
      ...prev,
      studentId: id,
      courseId: "",
    }));

    try {
      const res = await fetch(`/api/admin/students/courses/${id}`);
      const data = await res.json();
      setStudentCourses(data);
    } catch {
      toast.error("Could not load courses");
    }
  };

  const onCourseSelect = (courseId: string) => {
    setFormData((prev) => ({
      ...prev,
      courseId,
    }));
  };

  const handleChange = (e: any) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const generatePreview = async () => {
    if (!formData.studentId || !formData.courseId) {
      toast.error("Select student and course");
      return;
    }

    if (!formData.completionDate) {
      toast.error("Please select completion date");
      return;
    }

    try {
      const res = await fetch("/api/admin/certificate/create", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      if (!res.ok) throw new Error("Failed");

      const data = await res.json();

      if (data.previewUrl) {
        window.open(data.previewUrl, "_blank");
      } else {
        toast.error("Preview not received");
      }
    } catch {
      toast.error("Preview failed");
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">

      {/* HEADER */}
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()}>
          <ArrowLeft />
        </button>
        <h1 className="text-2xl font-bold">
          Certificate Generation Panel
        </h1>
      </div>

      <div className="bg-white p-6 rounded-xl border space-y-6">

        {/* SEARCH */}
        <div>
          <label className="block mb-1 font-medium">
            Search Student
          </label>
          <input
            placeholder="Enter name or registration number"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="border p-3 w-full rounded"
          />
        </div>

        {/* STUDENT SELECT */}
        <div>
          <label className="block mb-1 font-medium">
            Select Student
          </label>
          <select
            value={formData.studentId}
            onChange={(e) => onStudentSelect(e.target.value)}
            className="border p-3 w-full rounded"
          >
            <option value="">-- Select Student --</option>
            {filteredStudents.map((s) => (
              <option key={s.StudentId} value={s.StudentId}>
                {s.StudentFirstName} {s.StudentLastName} - {s.RegistrationNumber}
              </option>
            ))}
          </select>
        </div>

        {selectedStudent && (
          <>
            {/* COURSE */}
            <div>
              <label className="block mb-1 font-medium">
                Select Course
              </label>
              <select
                value={formData.courseId}
                onChange={(e) => onCourseSelect(e.target.value)}
                className="border p-3 w-full rounded"
              >
                <option value="">-- Select Course --</option>
                {studentCourses.map((c) => (
                  <option key={c.CourseId} value={c.CourseId}>
                    {c.CourseName}
                  </option>
                ))}
              </select>
            </div>

            {/* GRADE */}
            <div>
              <label className="block mb-1 font-medium">
                Grade
              </label>
              <select
                name="grade"
                value={formData.grade}
                onChange={handleChange}
                className="border p-3 w-full rounded"
              >
                {grades.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </div>

            {/* DATE OF JOINING */}
            <div>
              <label className="block mb-1 font-medium">
                Date of Joining
              </label>
              <input
                type="date"
                name="dateOfJoining"
                value={formData.dateOfJoining}
                onChange={handleChange}
                className="border p-3 w-full rounded"
              />
            </div>

            {/* COMPLETION DATE */}
            <div>
              <label className="block mb-1 font-medium">
                Course Completion Date
              </label>
              <input
                type="date"
                name="completionDate"
                value={formData.completionDate}
                onChange={handleChange}
                className="border p-3 w-full rounded"
              />
            </div>

            {/* ISSUE DATE */}
            <div>
              <label className="block mb-1 font-medium">
                Certificate Issue / Print Date
              </label>
              <input
                type="date"
                name="issueDate"
                value={formData.issueDate}
                onChange={handleChange}
                className="border p-3 w-full rounded"
              />
            </div>

            {/* TYPE */}
            <div>
              <label className="block mb-1 font-medium">
                Certificate Type
              </label>
              <select
                name="type"
                value={formData.type}
                onChange={handleChange}
                className="border p-3 w-full rounded"
              >
                <option value="basic">Basic Certificate</option>
                <option value="account">Accounts Certificate</option>
                <option value="diploma">Diploma Certificate</option>
                <option value="diploma_with_image">Diploma Certificate With Image</option>
                <option value="certificate_with_image">Certificate With Image</option>
              </select>
            </div>

            {/* BUTTON */}
            <button
              onClick={generatePreview}
              className="bg-black text-white px-6 py-3 rounded flex items-center gap-2"
            >
              <FileText /> Preview & Download Certificate
            </button>
          </>
        )}
      </div>
    </div>
  );
}