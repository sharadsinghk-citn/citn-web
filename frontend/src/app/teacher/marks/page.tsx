"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Award,
  BookOpen,
  User,
  Search,
  Save,
  Edit,
  Calculator,
} from "lucide-react";

/* ================= TYPES ================= */

interface Course {
  CourseId: number;
  CourseName: string;
}

interface Student {
  StudentId: number;
  StudentFirstName: string;
  StudentLastName: string;
  RegistrationNumber: string;
}

interface Exam {
  ExamId: number;
  ExamName: string;
  TheoryMaxMarks: number;
  PracticalMaxMarks: number;
  AssignmentMaxMarks: number;
  VivaMaxMarks: number;
}

interface Marks {
  TheoryObtainMarks: number;
  PracticaObtainMarks: number;
  AssignmentObtainMarks: number;
  VivaObtainMarks: number;
  Percentage: string;
  Grade: string;
}

/* ================= DEBOUNCE ================= */

function useDebounce(value: string, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);

  return debounced;
}

/* ================= MAIN ================= */

function TeacherMarksContent() {
  const searchParams = useSearchParams();
  const initialStudentId = searchParams.get("studentId");

  /* DATA */
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);

  /* SEARCH */
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);

  const [filteredStudents, setFiltered] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] =
    useState<Student | null>(null);

  /* SELECTION */
  const [courseId, setCourseId] = useState("");
  const [exam, setExam] = useState<Exam | null>(null);

  /* MARKS */
  const [theory, setTheory] = useState(0);
  const [practical, setPractical] = useState(0);
  const [assignment, setAssignment] = useState(0);
  const [viva, setViva] = useState(0);

  const [existingMarks, setExistingMarks] =
    useState<Marks | null>(null);

  const [loading, setLoading] = useState(false);

  /* ================= LOAD ================= */

  useEffect(() => {
    fetch("/api/teacher/my/courses")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []));

    fetch("/api/teacher/mycourse/students")
      .then((r) => r.json())
      .then((d) => {
        const list = d.students || [];
        setStudents(list);
        if (initialStudentId) {
          const matched = list.find(
            (s: Student) => String(s.StudentId) === String(initialStudentId)
          );
          if (matched) setSelectedStudent(matched);
        }
      });
  }, [initialStudentId]);

  /* ================= SEARCH FILTER ================= */

  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setFiltered([]);
      return;
    }

    const q = debouncedSearch.toLowerCase();

    const result = students
      .filter((s) =>
        `${s.StudentFirstName} ${s.StudentLastName} ${s.RegistrationNumber}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 20); // LIMIT

    setFiltered(result);
  }, [debouncedSearch, students]);

  /* ================= LOAD EXAMS ================= */

  useEffect(() => {
    if (!courseId) return;

    fetch(`/api/teacher/exams/course/${courseId}`)
      .then((r) => r.json())
      .then((d) => setExams(d.exams || []));
  }, [courseId]);

  /* ================= LOAD MARKS ================= */

  useEffect(() => {
    if (!selectedStudent || !courseId || !exam) return;

    fetch(
      `/api/teacher/marks/student/${selectedStudent.StudentId}/course/${courseId}/exam/${exam.ExamId}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (!d.exists) {
          setExistingMarks(null);
          resetMarks();
          return;
        }

        setExistingMarks(d.marks);

        setTheory(d.marks.TheoryObtainMarks || 0);
        setPractical(d.marks.PracticaObtainMarks || 0);
        setAssignment(d.marks.AssignmentObtainMarks || 0);
        setViva(d.marks.VivaObtainMarks || 0);
      });
  }, [selectedStudent, courseId, exam]);

  /* ================= HELPERS ================= */

  function resetMarks() {
    setTheory(0);
    setPractical(0);
    setAssignment(0);
    setViva(0);
  }

  const maxTotal =
    (exam?.TheoryMaxMarks || 0) +
    (exam?.PracticalMaxMarks || 0) +
    (exam?.AssignmentMaxMarks || 0) +
    (exam?.VivaMaxMarks || 0);

  const obtained = theory + practical + assignment + viva;

  const percentage =
    maxTotal > 0
      ? ((obtained / maxTotal) * 100).toFixed(2)
      : "0.00";

  /* ================= SUBMIT ================= */

  async function submit() {
    if (!selectedStudent || !courseId || !exam) {
      alert("Select all fields");
      return;
    }

    setLoading(true);

    const res = await fetch(
      `/api/teacher/marks/student/${selectedStudent.StudentId}/course/${courseId}/exam/${exam.ExamId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theory,
          practical,
          assignment,
          viva,
        }),
      }
    );

    setLoading(false);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      alert(err.message || "Save failed");
      return;
    }

    const saved = await res.json().catch(() => null);
    setExistingMarks({
      TheoryObtainMarks: theory,
      PracticaObtainMarks: practical,
      AssignmentObtainMarks: assignment,
      VivaObtainMarks: viva,
      Percentage: saved?.percentage || percentage,
      Grade: saved?.grade || "",
    });
    alert(existingMarks ? "Updated" : "Saved");
  }

  /* ================= UI ================= */

  return (
    <div className="max-w-6xl mx-auto space-y-6 p-4">

      {/* HEADER */}
      <div>
        <h1 className="text-2xl font-bold flex gap-2 items-center">
          <Award /> Marks Management
        </h1>
        <p className="text-gray-500">
          Search → Select → Enter → Save
        </p>
      </div>

      {/* ================= SEARCH ================= */}

      <div className="bg-white border rounded-xl p-5 space-y-4">

        <h2 className="font-semibold">1. Search Student</h2>

        <div className="relative">

          <Search className="absolute left-3 top-3 text-gray-400" />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Name / Reg No..."
            className="w-full pl-10 py-3 border rounded-lg"
          />

          {/* RESULT LIST */}
          {filteredStudents.length > 0 && !selectedStudent && (
            <div className="absolute z-10 bg-white border w-full mt-1 rounded-lg max-h-72 overflow-auto">

              {filteredStudents.map((s) => (
                <div
                  key={s.StudentId}
                  onClick={() => {
                    setSelectedStudent(s);
                    setSearch("");
                    setFiltered([]);
                  }}
                  className="px-4 py-2 cursor-pointer hover:bg-gray-100"
                >
                  <div className="font-medium">
                    {s.StudentFirstName} {s.StudentLastName}
                  </div>
                  <div className="text-sm text-gray-500">
                    {s.RegistrationNumber}
                  </div>
                </div>
              ))}

            </div>
          )}

        </div>

        {/* SELECTED CARD */}

        {selectedStudent && (
          <div className="flex justify-between items-center border rounded-lg p-4 bg-gray-50">

            <div>
              <h3 className="font-bold">
                {selectedStudent.StudentFirstName}{" "}
                {selectedStudent.StudentLastName}
              </h3>
              <p className="text-sm text-gray-600">
                {selectedStudent.RegistrationNumber}
              </p>
            </div>

            <button
              onClick={() => {
                setSelectedStudent(null);
                setCourseId("");
                setExam(null);
                resetMarks();
              }}
              className="text-sm text-red-500"
            >
              Change
            </button>
          </div>
        )}
      </div>

      {/* ================= SELECTION ================= */}

      {selectedStudent && (
        <div className="bg-white border rounded-xl p-5 space-y-4">

          <h2 className="font-semibold">2. Course & Exam</h2>

          <div className="grid md:grid-cols-2 gap-4">

            {/* COURSE */}
            <select
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                setExam(null);
              }}
              className="input-primary"
            >
              <option value="">Select Course</option>

              {courses.map((c) => (
                <option key={c.CourseId} value={c.CourseId}>
                  {c.CourseName}
                </option>
              ))}
            </select>

            {/* EXAM */}
            <select
              value={exam?.ExamId || ""}
              onChange={(e) => {
                const ex = exams.find(
                  (x) => x.ExamId == Number(e.target.value)
                );
                setExam(ex || null);
              }}
              disabled={!courseId}
              className="input-primary"
            >
              <option value="">Select Exam</option>

              {exams.map((e) => (
                <option key={e.ExamId} value={e.ExamId}>
                  {e.ExamName}
                </option>
              ))}
            </select>

          </div>
        </div>
      )}

      {/* ================= PREVIOUS MARKS ================= */}

      {existingMarks && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5">

          <h3 className="font-semibold mb-3">
            Previous Marks
          </h3>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">

            <Stat label="Theory" value={existingMarks.TheoryObtainMarks} />
            <Stat label="Practical" value={existingMarks.PracticaObtainMarks} />
            <Stat label="Assignment" value={existingMarks.AssignmentObtainMarks} />
            <Stat label="Viva" value={existingMarks.VivaObtainMarks} />

            <Stat label="%" value={existingMarks.Percentage} />
            <Stat label="Grade" value={existingMarks.Grade || "-"} />

          </div>
        </div>
      )}

      {/* ================= MARK ENTRY ================= */}

      {exam && (
        <div className="bg-white border rounded-xl p-6 space-y-6">

          <h2 className="font-semibold">
            3. Enter Marks
          </h2>

          <div className="grid md:grid-cols-4">

            <Mark label="Theory" max={exam.TheoryMaxMarks} v={theory} s={setTheory} />
            <Mark label="Practical" max={exam.PracticalMaxMarks} v={practical} s={setPractical} />
            <Mark label="Assignment" max={exam.AssignmentMaxMarks} v={assignment} s={setAssignment} />
            <Mark label="Viva" max={exam.VivaMaxMarks} v={viva} s={setViva} />

          </div>

          {/* SUMMARY */}

<div className="bg-gray-50 p-5 rounded-lg grid grid-cols-3 text-center gap-3">

            <div>
              <p className="text-sm text-gray-500">Obtained</p>
              <p className="font-bold text-xl">{obtained}</p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Max</p>
<p className="font-bold text-xl text-gray-700">
  {obtained} / {maxTotal}
</p>
            </div>

            <div>
              <p className="text-sm text-gray-500">%</p>
              <p className="font-bold text-xl flex justify-center gap-1 items-center">
                <Calculator size={18} />
                {percentage}
              </p>
            </div>

          </div>

          {/* SUBMIT */}

          <button
            onClick={submit}
            disabled={loading}
            className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            {loading ? "Saving..." : existingMarks ? "Update" : "Save"}
          </button>

        </div>
      )}

    </div>
  );
}

export default function TeacherMarksPage() {
  return (
    <Suspense fallback={<div className="p-6 text-center text-gray-500">Loading...</div>}>
      <TeacherMarksContent />
    </Suspense>
  );
}

/* ================= COMPONENTS ================= */

function Mark({
  label,
  max,
  v,
  s,
}: {
  label: string;
  max: number;
  v: number;
  s: (n: number) => void;
}) {
  return (
    <div className="space-y-2 text-center">

      {/* Label */}
      <label className="text-sm font-medium text-gray-700">
        {label}
      </label>

      {/* Input */}
      <input
        type="number"
        min={0}
        max={max}
        value={v}
        onChange={(e) =>
          s(Math.min(Number(e.target.value), max))
        }
        className="input-primary text-center font-semibold"
        placeholder={`0 - ${max}`}
      />

      {/* Obtained / Total */}
      <p className="text-xs text-gray-500">
        {v} / {max}
      </p>

    </div>
  );
}


function Stat({ label, value }: any) {
  return (
    <div className="bg-white rounded p-2 border text-center">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="font-bold">{value}</p>
    </div>
  );
}
