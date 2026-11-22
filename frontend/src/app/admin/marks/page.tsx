"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  User,
  Search,
  Save,
  Edit,
  Calculator,
  Plus,
  ListChecks,
  Trash2,
  RefreshCw,
  ArrowLeft,
  Loader2,
  CheckCircle2,
  X,
} from "lucide-react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

/* ================= TYPES ================= */

interface Course {
  CourseId: number;
  CourseName: string;
}

interface Student {
  StudentId: number;
  StudentFirstName: string;
  StudentLastName?: string | null;
  RegistrationNumber: string;
  CourseNames?: string | null;
}

interface Exam {
  ExamId: number;
  ExamName: string;
  TheoryMaxMarks: number;
  PracticalMaxMarks: number;
  AssignmentMaxMarks: number;
  VivaMaxMarks: number;
}

interface ExistingMarks {
  MarksId?: number;
  TheoryObtainMarks: number;
  PracticaObtainMarks: number;
  AssignmentObtainMarks: number;
  VivaObtainMarks: number;
  Percentage: string;
  Grade: string;
  CheckedBy?: string;
  ExamDate?: string;
}

interface MarksRecord {
  MarksId: number;
  StudentId: number;
  CourseId: number;
  ExamId: number;
  StudentName: string;
  RegistrationNumber?: string;
  CourseName: string;
  ExamName: string;
  TheoryObtainMarks: number;
  PracticaObtainMarks: number;
  AssignmentObtainMarks: number;
  VivaObtainMarks: number;
  TheoryMaxMarks?: number;
  PracticalMaxMarks?: number;
  AssignmentMaxMarks?: number;
  VivaMaxMarks?: number;
  MaximumMarks?: number;
  Percentage: number | string;
  Grade: string | null;
  ExamDate: string | null;
  CheckedBy: string | null;
}

/* ================= DEBOUNCE ================= */

function useDebounce(value: string, delay = 250) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);

  return debounced;
}

function AdminMarksContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialStudentId = searchParams.get("studentId");
  const initialCourseId = searchParams.get("courseId");
  const initialExamId = searchParams.get("examId");

  const [activeTab, setActiveTab] = useState<"entry" | "records">("entry");

  /* ================= DATA ================= */
  const [allCourses, setAllCourses] = useState<Course[]>([]);
  const [studentCourses, setStudentCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [allMarks, setAllMarks] = useState<MarksRecord[]>([]);

  /* ================= SEARCH & SELECTION ================= */
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [showAllCourses, setShowAllCourses] = useState(false);

  const [courseId, setCourseId] = useState("");
  const [exam, setExam] = useState<Exam | null>(null);

  /* ================= MARKS INPUTS ================= */
  const [theory, setTheory] = useState(0);
  const [practical, setPractical] = useState(0);
  const [assignment, setAssignment] = useState(0);
  const [viva, setViva] = useState(0);

  const [existingMarks, setExistingMarks] = useState<ExistingMarks | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingExams, setLoadingExams] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(false);

  /* ================= RECORDS FILTER ================= */
  const [recordsSearch, setRecordsSearch] = useState("");
  const [recordsCourseFilter, setRecordsCourseFilter] = useState("all");
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  /* ================= LOAD INITIAL DATA ================= */
  const fetchAllMarks = useCallback(async () => {
    setLoadingRecords(true);
    try {
      const res = await fetch("/api/admin/marks/all", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAllMarks(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to fetch marks records:", err);
    } finally {
      setLoadingRecords(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/teacher/my/courses", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.courses)) {
          setAllCourses(d.courses);
        } else if (Array.isArray(d)) {
          setAllCourses(d);
        }
      })
      .catch(() => {});

    fetch("/api/admin/students", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list: Student[] = Array.isArray(d)
          ? d
          : Array.isArray(d?.students)
          ? d.students
          : [];
        setStudents(list);

        if (initialStudentId) {
          const match = list.find(
            (s) => String(s.StudentId) === String(initialStudentId)
          );
          if (match) {
            setSelectedStudent(match);
          }
        }
      })
      .catch(() => toast.error("Failed to load students"));

    fetchAllMarks();
  }, [initialStudentId, fetchAllMarks]);

  /* ================= LOAD STUDENT ENROLLED COURSES ================= */
  useEffect(() => {
    if (!selectedStudent) {
      setStudentCourses([]);
      return;
    }

    fetch(`/api/admin/students/courses/${selectedStudent.StudentId}`, {
      cache: "no-store",
    })
      .then((r) => r.json())
      .then((d) => {
        const enrolled: Course[] = Array.isArray(d) ? d : [];
        setStudentCourses(enrolled);

        if (initialCourseId && String(selectedStudent.StudentId) === String(initialStudentId)) {
          const inEnrolled = enrolled.some(
            (c) => String(c.CourseId) === String(initialCourseId)
          );
          if (!inEnrolled) setShowAllCourses(true);
          setCourseId(String(initialCourseId));
        } else if (enrolled.length === 1 && !courseId) {
          setCourseId(String(enrolled[0].CourseId));
        }
      })
      .catch(() => setStudentCourses([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStudent]);

  /* ================= STUDENT SEARCH FILTER ================= */
  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setFilteredStudents([]);
      return;
    }

    const q = debouncedSearch.toLowerCase();
    const cleanQ = q.replaceAll("/", " ");

    const result = students
      .filter((s) => {
        const full = `${s.StudentFirstName} ${s.StudentLastName || ""} ${s.RegistrationNumber}`.toLowerCase();
        const cleanReg = s.RegistrationNumber.toLowerCase().replaceAll("/", " ");
        return full.includes(q) || cleanReg.includes(cleanQ);
      })
      .slice(0, 20);

    setFilteredStudents(result);
  }, [debouncedSearch, students]);

  /* ================= LOAD EXAMS FOR SELECTED COURSE ================= */
  useEffect(() => {
    if (!courseId) {
      setExams([]);
      setExam(null);
      return;
    }

    setLoadingExams(true);
    fetch(`/api/teacher/exams/course/${courseId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list: Exam[] = Array.isArray(d?.exams) ? d.exams : [];
        setExams(list);

        if (initialExamId) {
          const matched = list.find(
            (ex) => String(ex.ExamId) === String(initialExamId)
          );
          if (matched) {
            setExam(matched);
            return;
          }
        }

        if (list.length === 1) {
          setExam(list[0]);
        }
      })
      .catch(() => {
        setExams([]);
        toast.error("Failed to load exams for selected course");
      })
      .finally(() => setLoadingExams(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  /* ================= LOAD EXISTING MARKS ================= */
  const resetMarks = useCallback(() => {
    setTheory(0);
    setPractical(0);
    setAssignment(0);
    setViva(0);
  }, []);

  const loadExistingMarks = useCallback(async () => {
    if (!selectedStudent || !courseId || !exam) {
      setExistingMarks(null);
      resetMarks();
      return;
    }

    setLoadingExisting(true);
    try {
      const res = await fetch(
        `/api/teacher/marks/student/${selectedStudent.StudentId}/course/${courseId}/exam/${exam.ExamId}`,
        { cache: "no-store" }
      );
      const d = await res.json();

      if (!d?.exists) {
        setExistingMarks(null);
        resetMarks();
        return;
      }

      setExistingMarks(d.marks);
      setTheory(Number(d.marks.TheoryObtainMarks) || 0);
      setPractical(Number(d.marks.PracticaObtainMarks) || 0);
      setAssignment(Number(d.marks.AssignmentObtainMarks) || 0);
      setViva(Number(d.marks.VivaObtainMarks) || 0);
    } catch {
      setExistingMarks(null);
      resetMarks();
    } finally {
      setLoadingExisting(false);
    }
  }, [selectedStudent, courseId, exam, resetMarks]);

  useEffect(() => {
    loadExistingMarks();
  }, [loadExistingMarks]);

  /* ================= CALCULATIONS ================= */
  const maxTotal =
    (exam?.TheoryMaxMarks || 0) +
    (exam?.PracticalMaxMarks || 0) +
    (exam?.AssignmentMaxMarks || 0) +
    (exam?.VivaMaxMarks || 0);

  const obtained = theory + practical + assignment + viva;

  const percentage =
    maxTotal > 0 ? ((obtained / maxTotal) * 100).toFixed(2) : "0.00";

  const availableCourses =
    showAllCourses || studentCourses.length === 0 ? allCourses : studentCourses;

  /* ================= SUBMIT / UPSERT MARKS ================= */
  async function handleSubmit() {
    if (!selectedStudent || !courseId || !exam) {
      toast.error("Please select a student, course, and exam");
      return;
    }

    if (
      theory > (exam.TheoryMaxMarks || 0) ||
      practical > (exam.PracticalMaxMarks || 0) ||
      assignment > (exam.AssignmentMaxMarks || 0) ||
      viva > (exam.VivaMaxMarks || 0)
    ) {
      toast.error("Obtained marks cannot exceed maximum marks");
      return;
    }

    setSaving(true);
    try {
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

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.message || "Failed to save marks");
      }

      toast.success(
        existingMarks
          ? `Marks updated successfully (Grade: ${data.grade || "—"})`
          : `Marks uploaded successfully (Grade: ${data.grade || "—"})`
      );

      await loadExistingMarks();
      fetchAllMarks();
    } catch (err: any) {
      toast.error(err.message || "Failed to save marks");
    } finally {
      setSaving(false);
    }
  }

  /* ================= EDIT FROM RECORDS TABLE ================= */
  const handleEditRecord = (record: MarksRecord) => {
    const foundStudent = students.find(
      (s) => s.StudentId === record.StudentId
    ) || {
      StudentId: record.StudentId,
      StudentFirstName: record.StudentName,
      StudentLastName: "",
      RegistrationNumber: record.RegistrationNumber || `#${record.StudentId}`,
    };

    setSelectedStudent(foundStudent);
    setShowAllCourses(true);
    setCourseId(String(record.CourseId));

    fetch(`/api/teacher/exams/course/${record.CourseId}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const list: Exam[] = Array.isArray(d?.exams) ? d.exams : [];
        setExams(list);
        const foundExam = list.find((e) => e.ExamId === record.ExamId) || null;
        setExam(foundExam);
      });

    setActiveTab("entry");
  };

  /* ================= DELETE MARKS RECORD ================= */
  const handleDeleteRecord = async (record: MarksRecord) => {
    if (
      !confirm(
        `Delete marks for ${record.StudentName} (${record.CourseName} - ${record.ExamName})?`
      )
    ) {
      return;
    }

    setDeletingId(record.MarksId);
    try {
      const res = await fetch(`/api/admin/marks/${record.MarksId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data?.message || "Failed to delete marks");
      }

      toast.success("Marks deleted successfully");
      setAllMarks((prev) => prev.filter((m) => m.MarksId !== record.MarksId));
      if (existingMarks?.MarksId === record.MarksId) {
        setExistingMarks(null);
        resetMarks();
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to delete marks");
    } finally {
      setDeletingId(null);
    }
  };

  /* ================= FILTERED MARKS RECORDS ================= */
  const filteredRecords = allMarks.filter((m) => {
    if (
      recordsCourseFilter !== "all" &&
      String(m.CourseId) !== recordsCourseFilter
    ) {
      return false;
    }
    if (!recordsSearch.trim()) return true;
    const q = recordsSearch.toLowerCase();
    return (
      (m.StudentName || "").toLowerCase().includes(q) ||
      (m.RegistrationNumber || "").toLowerCase().includes(q) ||
      (m.CourseName || "").toLowerCase().includes(q) ||
      (m.ExamName || "").toLowerCase().includes(q) ||
      (m.Grade || "").toLowerCase().includes(q)
    );
  });

  /* ================= RENDER ================= */
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <ToastContainer position="top-right" autoClose={4000} />

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 rounded-lg hover:bg-stone-100"
            aria-label="Go back"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2 text-gray-900">
              <Award className="text-amber-600" /> Student Marks Management
            </h1>
            <p className="text-sm text-gray-500">
              Upload, edit, and manage exam marks for any student and course
            </p>
          </div>
        </div>

        {/* TABS */}
        <div className="flex bg-stone-100 rounded-lg p-1 self-start">
          <button
            onClick={() => setActiveTab("entry")}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition ${
              activeTab === "entry"
                ? "bg-white shadow text-gray-900"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <Plus size={16} /> Upload / Update Marks
          </button>
          <button
            onClick={() => setActiveTab("records")}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition ${
              activeTab === "records"
                ? "bg-white shadow text-gray-900"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <ListChecks size={16} /> All Marks ({allMarks.length})
          </button>
        </div>
      </div>

      {/* ================= TAB 1: UPLOAD / EDIT MARKS ================= */}
      {activeTab === "entry" && (
        <div className="space-y-6">
          {/* 1. STUDENT SEARCH */}
          <div className="bg-white border rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                <User size={18} className="text-blue-600" />
                1. Select Student
              </h2>
              {selectedStudent && (
                <button
                  onClick={() =>
                    router.push(`/admin/students/${selectedStudent.StudentId}`)
                  }
                  className="text-xs text-blue-600 hover:underline"
                >
                  View Student Profile →
                </button>
              )}
            </div>

            {!selectedStudent ? (
              <div className="relative">
                <Search
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student by name or registration number..."
                  className="w-full pl-10 pr-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />

                {filteredStudents.length > 0 && (
                  <div className="absolute z-20 bg-white border shadow-lg w-full mt-1 rounded-lg max-h-72 overflow-auto divide-y">
                    {filteredStudents.map((s) => (
                      <button
                        type="button"
                        key={s.StudentId}
                        onClick={() => {
                          setSelectedStudent(s);
                          setSearch("");
                          setFilteredStudents([]);
                          setCourseId("");
                          setExam(null);
                          setExistingMarks(null);
                          resetMarks();
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-blue-50 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-medium text-gray-900">
                            {s.StudentFirstName} {s.StudentLastName || ""}
                          </div>
                          <div className="text-xs text-gray-500">
                            {s.RegistrationNumber}
                          </div>
                        </div>
                        {s.CourseNames && (
                          <span className="text-xs bg-stone-100 text-stone-700 px-2 py-1 rounded">
                            {s.CourseNames}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {debouncedSearch.trim() && filteredStudents.length === 0 && (
                  <p className="text-sm text-gray-500 mt-2">
                    No matching students found for &ldquo;{debouncedSearch}&rdquo;.
                  </p>
                )}
              </div>
            ) : (
              <div className="flex justify-between items-center border rounded-lg p-4 bg-blue-50/50 border-blue-200">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                    {selectedStudent.StudentFirstName?.charAt(0) || "S"}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900">
                      {selectedStudent.StudentFirstName}{" "}
                      {selectedStudent.StudentLastName || ""}
                    </h3>
                    <p className="text-sm text-gray-600">
                      {selectedStudent.RegistrationNumber}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setSelectedStudent(null);
                    setCourseId("");
                    setExam(null);
                    setExistingMarks(null);
                    setShowAllCourses(false);
                    resetMarks();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-sm text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50"
                >
                  <X size={14} /> Change Student
                </button>
              </div>
            )}
          </div>

          {/* 2. COURSE & EXAM */}
          {selectedStudent && (
            <div className="bg-white border rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <BookOpen size={18} className="text-blue-600" />
                  2. Select Course & Exam
                </h2>

                {studentCourses.length > 0 && (
                  <label className="inline-flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showAllCourses}
                      onChange={(e) => setShowAllCourses(e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    Show all institute courses (including unassigned)
                  </label>
                )}
              </div>

              {studentCourses.length === 0 && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  This student has no active course mapping yet — showing all
                  active courses so you can still upload marks.
                </p>
              )}

              <div className="grid md:grid-cols-2 gap-4">
                {/* COURSE */}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Course
                  </label>
                  <select
                    value={courseId}
                    onChange={(e) => {
                      setCourseId(e.target.value);
                      setExam(null);
                      setExistingMarks(null);
                      resetMarks();
                    }}
                    className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">-- Select Course --</option>
                    {availableCourses.map((c) => (
                      <option key={c.CourseId} value={c.CourseId}>
                        {c.CourseName}
                      </option>
                    ))}
                  </select>
                </div>

                {/* EXAM */}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Exam
                  </label>
                  <select
                    value={exam?.ExamId || ""}
                    onChange={(e) => {
                      const ex = exams.find(
                        (x) => x.ExamId === Number(e.target.value)
                      );
                      setExam(ex || null);
                    }}
                    disabled={!courseId || loadingExams}
                    className="w-full border rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50"
                  >
                    <option value="">
                      {loadingExams
                        ? "Loading exams..."
                        : !courseId
                        ? "Select a course first"
                        : exams.length === 0
                        ? "No exams configured for this course"
                        : "-- Select Exam --"}
                    </option>
                    {exams.map((e) => (
                      <option key={e.ExamId} value={e.ExamId}>
                        {e.ExamName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* PREVIOUS MARKS BANNER */}
          {selectedStudent && exam && existingMarks && !loadingExisting && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-amber-900 flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-amber-600" />
                  Existing Marks Found (Editing Mode)
                </h3>
                {existingMarks.CheckedBy && (
                  <span className="text-xs text-amber-700">
                    Last updated by: <strong>{existingMarks.CheckedBy}</strong>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-sm">
                <StatBox label="Theory" value={existingMarks.TheoryObtainMarks} />
                <StatBox
                  label="Practical"
                  value={existingMarks.PracticaObtainMarks}
                />
                <StatBox
                  label="Assignment"
                  value={existingMarks.AssignmentObtainMarks}
                />
                <StatBox label="Viva" value={existingMarks.VivaObtainMarks} />
                <StatBox
                  label="Percentage"
                  value={`${existingMarks.Percentage}%`}
                />
                <StatBox label="Grade" value={existingMarks.Grade || "—"} />
              </div>
            </div>
          )}

          {/* 3. MARK ENTRY */}
          {selectedStudent && exam && (
            <div className="bg-white border rounded-xl p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                  <Edit size={18} className="text-blue-600" />
                  3. {existingMarks ? "Edit & Update Marks" : "Enter & Upload Marks"}
                </h2>
                {loadingExisting && (
                  <span className="text-xs text-gray-500 flex items-center gap-1">
                    <Loader2 size={14} className="animate-spin" /> Checking
                    existing marks...
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <MarkField
                  label="Theory"
                  max={exam.TheoryMaxMarks || 0}
                  value={theory}
                  onChange={setTheory}
                />
                <MarkField
                  label="Practical"
                  max={exam.PracticalMaxMarks || 0}
                  value={practical}
                  onChange={setPractical}
                />
                <MarkField
                  label="Assignment"
                  max={exam.AssignmentMaxMarks || 0}
                  value={assignment}
                  onChange={setAssignment}
                />
                <MarkField
                  label="Viva"
                  max={exam.VivaMaxMarks || 0}
                  value={viva}
                  onChange={setViva}
                />
              </div>

              {/* SUMMARY */}
              <div className="bg-stone-50 border p-5 rounded-xl grid grid-cols-3 text-center gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500">
                    Obtained Marks
                  </p>
                  <p className="font-bold text-2xl text-gray-900 mt-1">
                    {obtained}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500">
                    Total Score
                  </p>
                  <p className="font-bold text-2xl text-gray-700 mt-1">
                    {obtained} / {maxTotal}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500">
                    Percentage
                  </p>
                  <p className="font-bold text-2xl text-blue-600 flex justify-center gap-1 items-center mt-1">
                    <Calculator size={18} />
                    {percentage}%
                  </p>
                </div>
              </div>

              {/* SUBMIT */}
              <div className="flex justify-end">
                <button
                  onClick={handleSubmit}
                  disabled={saving || maxTotal <= 0}
                  className="w-full sm:w-auto px-8 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save size={18} />
                      {existingMarks ? "Update Marks" : "Upload Marks"}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: ALL MARKS RECORDS ================= */}
      {activeTab === "records" && (
        <div className="space-y-4">
          {/* FILTER BAR */}
          <div className="bg-white border rounded-xl p-4 flex flex-col md:flex-row gap-3 md:items-center">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={recordsSearch}
                onChange={(e) => setRecordsSearch(e.target.value)}
                placeholder="Search by student name, registration no., course, exam or grade..."
                className="w-full pl-9 pr-3 py-2.5 border rounded-lg text-sm"
              />
            </div>

            <select
              value={recordsCourseFilter}
              onChange={(e) => setRecordsCourseFilter(e.target.value)}
              className="border rounded-lg px-3 py-2.5 text-sm"
            >
              <option value="all">All Courses</option>
              {allCourses.map((c) => (
                <option key={c.CourseId} value={String(c.CourseId)}>
                  {c.CourseName}
                </option>
              ))}
            </select>

            <button
              onClick={fetchAllMarks}
              className="flex items-center justify-center gap-2 border rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-gray-50"
            >
              <RefreshCw
                size={15}
                className={loadingRecords ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          {/* TABLE */}
          <div className="bg-white border rounded-xl overflow-hidden">
            {loadingRecords ? (
              <div className="p-12 flex flex-col items-center text-gray-500">
                <Loader2 className="animate-spin mb-2" />
                Loading marks records...
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="p-12 text-center text-gray-500">
                <Award size={40} className="mx-auto mb-3 text-gray-300" />
                <p className="font-medium text-gray-700">No marks records found</p>
                <p className="text-sm mt-1">
                  Switch to &ldquo;Upload / Update Marks&rdquo; to enter student exam scores.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50 text-left text-gray-600 border-b">
                      <th className="px-4 py-3 font-semibold">Student</th>
                      <th className="px-4 py-3 font-semibold">Course & Exam</th>
                      <th className="px-4 py-3 font-semibold text-center">Theory</th>
                      <th className="px-4 py-3 font-semibold text-center">Practical</th>
                      <th className="px-4 py-3 font-semibold text-center">Assignment</th>
                      <th className="px-4 py-3 font-semibold text-center">Viva</th>
                      <th className="px-4 py-3 font-semibold text-center">% / Grade</th>
                      <th className="px-4 py-3 font-semibold">Checked By</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredRecords.map((m) => (
                      <tr key={m.MarksId} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-900">
                            {m.StudentName}
                          </div>
                          {m.RegistrationNumber && (
                            <div className="text-xs text-gray-500">
                              {m.RegistrationNumber}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-gray-800">
                            {m.ExamName}
                          </div>
                          <div className="text-xs text-gray-500">
                            {m.CourseName}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          {m.TheoryObtainMarks ?? 0}
                          {m.TheoryMaxMarks ? (
                            <span className="text-xs text-gray-400">
                              /{m.TheoryMaxMarks}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {m.PracticaObtainMarks ?? 0}
                          {m.PracticalMaxMarks ? (
                            <span className="text-xs text-gray-400">
                              /{m.PracticalMaxMarks}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {m.AssignmentObtainMarks ?? 0}
                          {m.AssignmentMaxMarks ? (
                            <span className="text-xs text-gray-400">
                              /{m.AssignmentMaxMarks}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-center">
                          {m.VivaObtainMarks ?? 0}
                          {m.VivaMaxMarks ? (
                            <span className="text-xs text-gray-400">
                              /{m.VivaMaxMarks}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className="font-semibold text-gray-900">
                            {m.Percentage != null
                              ? `${Number(m.Percentage).toFixed(2)}%`
                              : "—"}
                          </div>
                          {m.Grade && (
                            <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              Grade {m.Grade}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-600">
                          <div>{m.CheckedBy || "—"}</div>
                          {m.ExamDate && (
                            <div className="text-gray-400">
                              {new Date(m.ExamDate).toLocaleDateString("en-IN")}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              title="Edit Marks"
                              onClick={() => handleEditRecord(m)}
                              className="p-2 rounded-lg text-blue-600 hover:bg-blue-50"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              title="Delete Marks"
                              disabled={deletingId === m.MarksId}
                              onClick={() => handleDeleteRecord(m)}
                              className="p-2 rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              {deletingId === m.MarksId ? (
                                <Loader2 size={16} className="animate-spin" />
                              ) : (
                                <Trash2 size={16} />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminMarksPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center items-center min-h-[300px]">
          <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
        </div>
      }
    >
      <AdminMarksContent />
    </Suspense>
  );
}

/* ================= SUBCOMPONENTS ================= */

function MarkField({
  label,
  max,
  value,
  onChange,
}: {
  label: string;
  max: number;
  value: number;
  onChange: (n: number) => void;
}) {
  const disabled = max <= 0;

  return (
    <div className="border rounded-xl p-4 space-y-2 bg-stone-50/40">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-800">{label}</label>
        <span className="text-xs text-gray-500">Max: {max}</span>
      </div>

      <input
        type="number"
        min={0}
        max={max}
        disabled={disabled}
        value={value}
        onChange={(e) => {
          const raw = Number(e.target.value);
          if (isNaN(raw)) {
            onChange(0);
            return;
          }
          onChange(Math.max(0, Math.min(raw, max)));
        }}
        className="w-full border rounded-lg px-3 py-2 text-center text-lg font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-400"
        placeholder={`0 - ${max}`}
      />

      <p className="text-xs text-center text-gray-500">
        {value} / {max}
      </p>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white rounded-lg p-2.5 border border-amber-200/70 text-center">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="font-bold text-gray-900 mt-0.5">{value}</p>
    </div>
  );
}
