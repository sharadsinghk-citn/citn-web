"use client";

import { useEffect, useState } from "react";
import { Award, BookOpen, User, Calculator, Save, Edit } from "lucide-react";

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

export default function TeacherMarksPage() {
  // Data states
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);

  // Selection states
  const [courseId, setCourseId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [exam, setExam] = useState<Exam | null>(null);

  // Marks states
  const [theory, setTheory] = useState(0);
  const [practical, setPractical] = useState(0);
  const [assignment, setAssignment] = useState(0);
  const [viva, setViva] = useState(0);

  const [loading, setLoading] = useState(false);
  const [hasExistingMarks, setHasExistingMarks] = useState(false);

  // Load initial data
  useEffect(() => {
    fetch("/api/teacher/my/courses")
      .then((r) => r.json())
      .then((d) => setCourses(d.courses || []));

    fetch("/api/teacher/mycourse/students")
      .then((r) => r.json())
      .then((d) => setStudents(d.students || []));
  }, []);

  // Load exams when course changes
  useEffect(() => {
    if (!courseId) {
      setExams([]);
      setExam(null);
      return;
    }

    fetch(`/api/teacher/exams/course/${courseId}`)
      .then((r) => r.json())
      .then((d) => setExams(d.exams || []));
  }, [courseId]);

  // Load existing marks when all criteria are selected
  useEffect(() => {
    if (!courseId || !studentId || !exam) return;

    fetch(
      `/api/teacher/marks/student/${studentId}/course/${courseId}/exam/${exam.ExamId}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (!d.exists) {
          setHasExistingMarks(false);
          setTheory(0);
          setPractical(0);
          setAssignment(0);
          setViva(0);
          return;
        }

        setHasExistingMarks(true);
        setTheory(d.marks.TheoryObtainMarks || 0);
        setPractical(d.marks.PracticaObtainMarks || 0);
        setAssignment(d.marks.AssignmentObtainMarks || 0);
        setViva(d.marks.VivaObtainMarks || 0);
      });
  }, [courseId, studentId, exam]);

  // Calculations
  const maxTotal =
    (exam?.TheoryMaxMarks || 0) +
    (exam?.PracticalMaxMarks || 0) +
    (exam?.AssignmentMaxMarks || 0) +
    (exam?.VivaMaxMarks || 0);

  const obtainedTotal = theory + practical + assignment + viva;

  const percentage =
    maxTotal > 0
      ? ((obtainedTotal / maxTotal) * 100).toFixed(2)
      : "0.00";

  const isInvalid =
    obtainedTotal > maxTotal ||
    theory < 0 ||
    practical < 0 ||
    assignment < 0 ||
    viva < 0;

  // Submit marks
  const submitMarks = async () => {
    if (!courseId || !studentId || !exam) {
      alert("Please select Course, Student and Exam");
      return;
    }

    if (isInvalid) {
      alert("Marks exceed allowed maximum or contain negative values");
      return;
    }

    setLoading(true);

    const res = await fetch(
      `/api/teacher/marks/student/${studentId}/course/${courseId}/exam/${exam.ExamId}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theory,
          practical,
          assignment,
          viva,
          percentage,
          grade: null,
        }),
      }
    );

    setLoading(false);

    if (!res.ok) {
      alert("Failed to save marks");
      return;
    }

    alert(
      hasExistingMarks
        ? "Marks updated successfully!"
        : "Marks saved successfully!"
    );
    setHasExistingMarks(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Award className="h-6 w-6" />
            Marks Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Enter and manage student marks for exams
          </p>
        </div>
      </div>

      {/* Selection Card */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Select Details
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Course Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              Course
            </label>
            <select
              value={courseId}
              onChange={(e) => {
                setCourseId(e.target.value);
                setStudentId("");
                setExam(null);
              }}
              className="w-full input-primary"
            >
              <option value="">Select Course</option>
              {courses.map((c) => (
                <option key={c.CourseId} value={c.CourseId}>
                  {c.CourseName}
                </option>
              ))}
            </select>
          </div>

          {/* Student Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
              <User className="h-4 w-4" />
              Student
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full input-primary"
              disabled={!courseId}
            >
              <option value="">Select Student</option>
              {students.map((s) => (
                <option key={s.StudentId} value={s.StudentId}>
                  {s.StudentFirstName} {s.StudentLastName} ({s.RegistrationNumber})
                </option>
              ))}
            </select>
          </div>

          {/* Exam Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Exam
            </label>
            <select
              value={exam?.ExamId || ""}
              onChange={(e) => {
                const selected = exams.find(
                  (x) => x.ExamId === Number(e.target.value)
                );
                setExam(selected || null);
                setHasExistingMarks(false);
              }}
              className="w-full input-primary"
              disabled={!studentId}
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
      </div>

      {/* Marks Entry Card */}
      {exam && (
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Enter Marks for {exam.ExamName}
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                Maximum marks: Theory ({exam.TheoryMaxMarks}), Practical ({exam.PracticalMaxMarks}),
                Assignment ({exam.AssignmentMaxMarks}), Viva ({exam.VivaMaxMarks})
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <div className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg">
                Total Max: {maxTotal}
              </div>
            </div>
          </div>

          {/* Marks Input Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <MarkInput
              label="Theory"
              max={exam.TheoryMaxMarks}
              value={theory}
              setValue={setTheory}
            />
            <MarkInput
              label="Practical"
              max={exam.PracticalMaxMarks}
              value={practical}
              setValue={setPractical}
            />
            <MarkInput
              label="Assignment"
              max={exam.AssignmentMaxMarks}
              value={assignment}
              setValue={setAssignment}
            />
            <MarkInput
              label="Viva"
              max={exam.VivaMaxMarks}
              value={viva}
              setValue={setViva}
            />
          </div>

          {/* Summary */}
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center">
                <div className="text-sm text-gray-500">Obtained Total</div>
                <div className="text-2xl font-bold text-gray-900">
                  {obtainedTotal}
                </div>
              </div>
              <div className="text-center">
                <div className="text-sm text-gray-500">Maximum Total</div>
                <div className="text-2xl font-bold text-gray-900">
                  {maxTotal}
                </div>
              </div>
              <div className="text-center">
                <div className="text-sm text-gray-500">Percentage</div>
                <div className="text-2xl font-bold text-gray-900 flex items-center justify-center gap-2">
                  <Calculator className="h-5 w-5" />
                  {percentage}%
                </div>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            onClick={submitMarks}
            disabled={loading || isInvalid}
            className="w-full sm:w-auto px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Saving...
              </>
            ) : hasExistingMarks ? (
              <>
                <Edit className="h-5 w-5" />
                Update Marks
              </>
            ) : (
              <>
                <Save className="h-5 w-5" />
                Save Marks
              </>
            )}
          </button>

          {isInvalid && (
            <p className="mt-3 text-sm text-red-600">
              Error: Marks exceed maximum allowed or contain negative values
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function MarkInput({
  label,
  max,
  value,
  setValue,
}: {
  label: string;
  max: number;
  value: number;
  setValue: (v: number) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">
        {label}
      </label>
      <div className="relative">
        <input
          type="number"
          min={0}
          max={max}
          value={value}
          onChange={(e) => {
            const val = Math.min(Number(e.target.value), max);
            setValue(val);
          }}
          className="w-full input-primary"
          placeholder={`0-${max}`}
        />
        <div className="absolute right-3 top-1/2 transform -translate-y-1/2 text-sm text-gray-500">
          /{max}
        </div>
      </div>
    </div>
  );
}