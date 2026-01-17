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
    issueDate: new Date().toISOString().split("T")[0],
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
    // DO NOT change dateOfJoining here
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
    courseId: courseId
    // DO NOT modify dateOfJoining here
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

  try {
    console.log("Final Form Data:", formData);

    const res = await fetch("/api/admin/certificate/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(formData),
    });

    if (!res.ok) throw new Error("Failed to generate");

    const data = await res.json();

    if (data.previewUrl) {
      window.open(data.previewUrl, "_blank");
    } else {
      toast.error("Preview URL not received");
    }

  } catch (err) {
    toast.error("Preview failed");
  }
};

return (
    <div className="max-w-5xl mx-auto p-6 space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => router.back()}>
          <ArrowLeft />
        </button>
        <h1 className="text-2xl font-bold">Certificate Generation</h1>
      </div>

      <div className="bg-white p-6 rounded-xl border space-y-6">
        <div>
          <input
            placeholder="Search student..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="border p-3 w-full rounded"
          />
        </div>

        <select
          value={formData.studentId}
          onChange={(e) => onStudentSelect(e.target.value)}
          className="border p-3 w-full rounded"
          >
          <option>Select Student</option>
          {filteredStudents.map((s) => (
              <option key={s.StudentId} value={s.StudentId}>
              {s.StudentFirstName} {s.StudentLastName} - {s.RegistrationNumber}
            </option>
          ))}
        </select>

        {selectedStudent && (
          <>
<select
  name="courseId"
  value={formData.courseId}
  onChange={(e) => onCourseSelect(e.target.value)}

              className="border p-3 w-full rounded"
            >
              <option>Select Course</option>
              {studentCourses.map((c) => (
                <option key={c.CourseId} value={c.CourseId}>
                  {c.CourseName}
                </option>
              ))}
            </select>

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

            <input
              type="date"
              name="dateOfJoining"
              value={formData.dateOfJoining}
              onChange={handleChange}
              className="border p-3 w-full rounded"
            />

            <input
              type="date"
              name="issueDate"
              value={formData.issueDate}
              onChange={handleChange}
              className="border p-3 w-full rounded"
            />

<select
  name="type"
  value={formData.type}
  onChange={handleChange}
  className="border p-3 w-full rounded"
>
  <option value="basic">Basic Certificate</option>
  <option value="account">Accounts Certificate</option>
  <option value="diploma">Diploma Certificate</option>
</select>


            <button
              onClick={generatePreview}
              className="bg-black text-white px-6 py-3 rounded flex items-center gap-2"
            >
              <FileText /> Preview & Download
            </button>
          </>
        )}
      </div>
    </div>
  );
}
