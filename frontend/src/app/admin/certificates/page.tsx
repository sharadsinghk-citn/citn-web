"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Search,
  FileText,
  Award,
  Download,
  Eye,
  RefreshCw,
  X,
  Loader2,
  CalendarDays,
  BadgeCheck,
  Ban,
  ShieldCheck,
  Plus,
  ListChecks,
  Trash2,
} from "lucide-react";
import { toast } from "react-toastify";

/* ============================================================
   TYPES
============================================================ */
interface CertificateRecord {
  CertificateId: number;
  CertificateNumber: string;
  StudentId: number;
  CourseId: number;
  StudentName: string;
  RegistrationNumber?: string;
  EmailId?: string;
  CourseName?: string;
  CertificateType: string;
  Grade?: string;
  DateOfJoining?: string;
  CompletionDate?: string;
  IssueDate?: string;
  Status: string;
  GeneratedByName?: string;
  CreatedOn: string;
  UpdatedOn?: string;
  HasPdf: boolean;
  HasDocx: boolean;
}

interface CertificateStats {
  total: number;
  today: number;
  thisMonth: number;
  thisYear: number;
  issued: number;
  revoked: number;
  byType: { type: string; count: number }[];
}

const TYPE_LABELS: Record<string, string> = {
  basic: "Basic Certificate",
  account: "Accounts Certificate",
  diploma: "Diploma Certificate",
  diploma_with_image: "Diploma With Image",
  certificate_with_image: "Certificate With Image",
};

const formatDate = (d?: string | null) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return d;
  }
};

const formatDateTime = (d?: string | null) => {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return d;
  }
};

function StatusBadge({ status }: { status: string }) {
  const isIssued = status === "Issued";
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
        isIssued
          ? "bg-green-100 text-green-700"
          : "bg-red-100 text-red-700"
      }`}
    >
      {isIssued ? <BadgeCheck size={12} /> : <Ban size={12} />}
      {status}
    </span>
  );
}

/* ============================================================
   PAGE
============================================================ */
export default function CertificatesPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"manage" | "generate">("manage");

  /* ---------------- MANAGE STATE ---------------- */
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [stats, setStats] = useState<CertificateStats | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const PAGE_SIZE = 20;

  const [selectedCert, setSelectedCert] = useState<CertificateRecord | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Stats change rarely — fetched separately so typing in the search
  // box doesn't re-run the aggregate queries on every keystroke.
  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/certificate/stats`, { cache: "no-store" });
      if (res.ok) setStats(await res.json());
    } catch {
      /* stats are non-critical; list errors are surfaced separately */
    }
  }, []);

  const fetchCertificates = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setListLoading(true);
      setListError(null);

      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (typeFilter !== "all") params.set("type", typeFilter);
        if (statusFilter !== "all") params.set("status", statusFilter);
        params.set("page", String(page));
        params.set("pageSize", String(PAGE_SIZE));

        const listRes = await fetch(
          `/api/admin/certificate/list?${params.toString()}`,
          { cache: "no-store" }
        );

        if (!listRes.ok) {
          const err = await listRes.json().catch(() => ({}));
          throw new Error(err.message || "Failed to load certificates");
        }

        const listData = await listRes.json();

        // Paginated shape { items, total } (legacy array kept as fallback)
        if (Array.isArray(listData)) {
          setCertificates(listData);
          setTotal(listData.length);
        } else {
          setCertificates(Array.isArray(listData.items) ? listData.items : []);
          setTotal(listData.total || 0);
        }
      } catch (err: any) {
        setListError(err.message || "Failed to load certificates");
      } finally {
        setListLoading(false);
      }
    },
    [search, typeFilter, statusFilter, page]
  );

  // Stats: once on mount
  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Reset to page 1 when filters/search change
  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, statusFilter]);

  // List fetch (search debounced)
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      fetchCertificates();
    }, 350);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [fetchCertificates]);

  const downloadCertificate = (cert: CertificateRecord, format: "pdf" | "docx") => {
    const a = document.createElement("a");
    a.href = `/api/admin/certificate/download/${cert.CertificateId}?format=${format}`;
    a.download = `${cert.CertificateNumber}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast.success(`Downloading ${cert.CertificateNumber}`);
  };

  const openCertificate = (cert: CertificateRecord) => {
    window.open(
      `/api/admin/certificate/download/${cert.CertificateId}?format=pdf&inline=1`,
      "_blank"
    );
  };

  const updateStatus = async (cert: CertificateRecord, status: "Issued" | "Revoked") => {
    setStatusUpdating(true);
    try {
      const res = await fetch(`/api/admin/certificate/${cert.CertificateId}/status`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update status");

      toast.success(data.message || `Certificate marked as ${status}`);
      setSelectedCert(data.certificate);
      fetchCertificates({ silent: true });
      fetchStats();
    } catch (err: any) {
      toast.error(err.message || "Failed to update status");
    } finally {
      setStatusUpdating(false);
    }
  };

  const [deletingId, setDeletingId] = useState<number | null>(null);

  const deleteCertificate = async (cert: CertificateRecord) => {
    const confirmed = window.confirm(
      `Permanently delete certificate ${cert.CertificateNumber} for ${cert.StudentName}?\n\n` +
        "This will permanently remove the certificate record AND its stored PDF file from the server. " +
        "This action cannot be undone."
    );
    if (!confirmed) return;

    setDeletingId(cert.CertificateId);
    try {
      const res = await fetch(`/api/admin/certificate/${cert.CertificateId}`, {
        method: "DELETE",
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to delete certificate");
      }

      toast.success(data.message || "Certificate permanently deleted");

      // Remove from local state immediately, then refetch authoritative data
      setCertificates((prev) =>
        prev.filter((c) => c.CertificateId !== cert.CertificateId)
      );
      setTotal((t) => Math.max(0, t - 1));
      if (selectedCert?.CertificateId === cert.CertificateId) {
        setSelectedCert(null);
      }
      fetchCertificates({ silent: true });
      fetchStats();
    } catch (err: any) {
      toast.error(err.message || "Failed to delete certificate");
    } finally {
      setDeletingId(null);
    }
  };

  /* ---------------- GENERATE STATE (existing flow, now persistent) ---------------- */
  const [students, setStudents] = useState<any[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<any[]>([]);
  const [studentCourses, setStudentCourses] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [generating, setGenerating] = useState(false);
  const [lastGenerated, setLastGenerated] = useState<CertificateRecord | null>(null);

  const [formData, setFormData] = useState({
    studentId: "",
    courseId: "",
    grade: "A",
    dateOfJoining: "",
    completionDate: "",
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
      setStudents(Array.isArray(data) ? data : []);
      setFilteredStudents(Array.isArray(data) ? data : []);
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
    setFormData((prev) => ({ ...prev, studentId: id, courseId: "" }));

    try {
      const res = await fetch(`/api/admin/students/courses/${id}`);
      const data = await res.json();
      setStudentCourses(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Could not load courses");
    }
  };

  const onCourseSelect = (courseId: string) => {
    setFormData((prev) => ({ ...prev, courseId }));
  };

  const handleChange = (e: any) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const generateCertificate = async () => {
    if (!formData.studentId || !formData.courseId) {
      toast.error("Select student and course");
      return;
    }

    if (!formData.completionDate) {
      toast.error("Please select completion date");
      return;
    }

    setGenerating(true);
    setLastGenerated(null);

    try {
      const res = await fetch("/api/admin/certificate/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Certificate generation failed");
      }

      if (data.certificate) {
        setLastGenerated(data.certificate);

        if (data.alreadyExists) {
          toast.info(
            data.message ||
              `Certificate already exists (${data.certificate.CertificateNumber})`
          );
        } else {
          toast.success(
            `Certificate ${data.certificate.CertificateNumber} generated successfully`
          );
        }

        // Refresh the management list so the new record shows up instantly
        fetchCertificates({ silent: true });
        fetchStats();
      } else if (data.previewUrl) {
        // Backward-compatible fallback
        window.open(data.previewUrl, "_blank");
      } else {
        toast.error("No certificate data received");
      }
    } catch (err: any) {
      toast.error(err.message || "Certificate generation failed");
    } finally {
      setGenerating(false);
    }
  };

  /* ============================================================
     RENDER
  ============================================================ */
  return (
    <div className="max-w-7xl mx-auto p-6 space-y-6">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} aria-label="Go back">
            <ArrowLeft />
          </button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Award className="text-amber-500" /> Certificate Management
            </h1>
            <p className="text-sm text-gray-500">
              Generate, track, verify and download student certificates
            </p>
          </div>
        </div>

        {/* TABS */}
        <div className="flex bg-gray-100 rounded-lg p-1 self-start">
          <button
            onClick={() => setActiveTab("manage")}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition ${
              activeTab === "manage"
                ? "bg-white shadow text-gray-900"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <ListChecks size={16} /> Manage Certificates
          </button>
          <button
            onClick={() => setActiveTab("generate")}
            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition ${
              activeTab === "generate"
                ? "bg-white shadow text-gray-900"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            <Plus size={16} /> Generate New
          </button>
        </div>
      </div>

      {/* ================= MANAGE TAB ================= */}
      {activeTab === "manage" && (
        <div className="space-y-6">
          {/* STATS */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border rounded-xl p-4">
              <p className="text-sm text-gray-500">Total Certificates</p>
              <p className="text-2xl font-bold">{stats?.total ?? "—"}</p>
            </div>
            <div className="bg-white border rounded-xl p-4">
              <p className="text-sm text-gray-500">Generated Today</p>
              <p className="text-2xl font-bold text-amber-600">
                {stats?.today ?? "—"}
              </p>
            </div>
            <div className="bg-white border rounded-xl p-4">
              <p className="text-sm text-gray-500">This Month</p>
              <p className="text-2xl font-bold text-blue-600">
                {stats?.thisMonth ?? "—"}
              </p>
            </div>
            <div className="bg-white border rounded-xl p-4">
              <p className="text-sm text-gray-500">Revoked</p>
              <p className="text-2xl font-bold text-red-600">
                {stats?.revoked ?? "—"}
              </p>
            </div>
          </div>

          {/* FILTERS */}
          <div className="bg-white border rounded-xl p-4 flex flex-col md:flex-row gap-3 md:items-center">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by student name, registration no. or certificate ID (e.g. CERT-2026-000123)"
                className="border rounded-lg pl-9 pr-3 py-2.5 w-full text-sm"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="border rounded-lg px-3 py-2.5 text-sm"
            >
              <option value="all">All Types</option>
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="border rounded-lg px-3 py-2.5 text-sm"
            >
              <option value="all">All Statuses</option>
              <option value="Issued">Issued</option>
              <option value="Revoked">Revoked</option>
            </select>

            <button
              onClick={() => {
                fetchCertificates();
                fetchStats();
              }}
              className="flex items-center justify-center gap-2 border rounded-lg px-4 py-2.5 text-sm font-medium hover:bg-gray-50"
            >
              <RefreshCw size={15} className={listLoading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {/* TABLE */}
          <div className="bg-white border rounded-xl overflow-hidden">
            {listLoading ? (
              <div className="p-10 flex flex-col items-center text-gray-500">
                <Loader2 className="animate-spin mb-3" />
                Loading certificates…
              </div>
            ) : listError ? (
              <div className="p-10 text-center">
                <p className="text-red-600 font-medium mb-3">{listError}</p>
                <button
                  onClick={() => fetchCertificates()}
                  className="bg-black text-white px-4 py-2 rounded-lg text-sm"
                >
                  Try Again
                </button>
              </div>
            ) : certificates.length === 0 ? (
              <div className="p-12 text-center text-gray-500">
                <Award size={40} className="mx-auto mb-3 text-gray-300" />
                <p className="font-medium text-gray-700">No certificates found</p>
                <p className="text-sm mt-1">
                  {search || typeFilter !== "all" || statusFilter !== "all"
                    ? "Try changing your search or filters."
                    : "Generated certificates will appear here automatically."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 text-left text-gray-600">
                      <th className="px-4 py-3 font-semibold">Student</th>
                      <th className="px-4 py-3 font-semibold">Student ID</th>
                      <th className="px-4 py-3 font-semibold">Certificate ID</th>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Course</th>
                      <th className="px-4 py-3 font-semibold">Generated On</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {certificates.map((cert) => (
                      <tr
                        key={cert.CertificateId}
                        className="border-t hover:bg-amber-50/40 transition"
                      >
                        <td className="px-4 py-3 font-medium text-gray-900">
                          {cert.StudentName}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {cert.RegistrationNumber || cert.StudentId}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">
                            {cert.CertificateNumber}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {TYPE_LABELS[cert.CertificateType] || cert.CertificateType}
                        </td>
                        <td className="px-4 py-3 text-gray-600">
                          {cert.CourseName || "—"}
                        </td>
                        <td className="px-4 py-3 text-gray-600 whitespace-nowrap">
                          {formatDateTime(cert.CreatedOn)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={cert.Status} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              title="View details"
                              onClick={() => setSelectedCert(cert)}
                              className="p-2 rounded-lg hover:bg-gray-100 text-gray-600"
                            >
                              <Eye size={16} />
                            </button>
                            <button
                              title="Open certificate"
                              onClick={() => openCertificate(cert)}
                              className="p-2 rounded-lg hover:bg-gray-100 text-gray-600"
                            >
                              <FileText size={16} />
                            </button>
                            <button
                              title="Download PDF"
                              onClick={() => downloadCertificate(cert, "pdf")}
                              className="p-2 rounded-lg hover:bg-gray-100 text-gray-600"
                            >
                              <Download size={16} />
                            </button>
                            <button
                              title="Permanently delete certificate"
                              disabled={deletingId === cert.CertificateId}
                              onClick={() => deleteCertificate(cert)}
                              className="p-2 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-50"
                            >
                              {deletingId === cert.CertificateId ? (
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

          {!listLoading && !listError && certificates.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-gray-500">
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, total)} of {total} certificate
                {total === 1 ? "" : "s"} • Records are stored permanently and
                remain available across sessions.
              </p>
              {total > PAGE_SIZE && (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="border rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-sm text-gray-600">
                    Page {page} of {Math.max(1, Math.ceil(total / PAGE_SIZE))}
                  </span>
                  <button
                    onClick={() =>
                      setPage((p) =>
                        p < Math.ceil(total / PAGE_SIZE) ? p + 1 : p
                      )
                    }
                    disabled={page >= Math.ceil(total / PAGE_SIZE)}
                    className="border rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= GENERATE TAB ================= */}
      {activeTab === "generate" && (
        <div className="max-w-3xl space-y-6">
          <div className="bg-white p-6 rounded-xl border space-y-6">
            {/* SEARCH */}
            <div>
              <label className="block mb-1 font-medium">Search Student</label>
              <input
                placeholder="Enter name or registration number"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="border p-3 w-full rounded"
              />
            </div>

            {/* STUDENT SELECT */}
            <div>
              <label className="block mb-1 font-medium">Select Student</label>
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
                  <label className="block mb-1 font-medium">Select Course</label>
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
                  <label className="block mb-1 font-medium">Grade</label>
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
                  <label className="block mb-1 font-medium">Date of Joining</label>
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
                  <label className="block mb-1 font-medium">Certificate Type</label>
                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleChange}
                    className="border p-3 w-full rounded"
                  >
                    <option value="basic">Basic Certificate</option>
                    <option value="account">Accounts Certificate</option>
                    <option value="diploma">Diploma Certificate</option>
                    <option value="diploma_with_image">
                      Diploma Certificate With Image
                    </option>
                    <option value="certificate_with_image">
                      Certificate With Image
                    </option>
                  </select>
                </div>

                {/* BUTTON */}
                <button
                  onClick={generateCertificate}
                  disabled={generating}
                  className="bg-black text-white px-6 py-3 rounded flex items-center gap-2 disabled:opacity-60"
                >
                  {generating ? (
                    <>
                      <Loader2 className="animate-spin" size={18} /> Generating…
                    </>
                  ) : (
                    <>
                      <FileText size={18} /> Generate & Save Certificate
                    </>
                  )}
                </button>
                <p className="text-xs text-gray-500">
                  If a certificate already exists for this student, course and
                  type, the existing certificate is returned — duplicates are
                  never created.
                </p>
              </>
            )}
          </div>

          {/* SUCCESS PANEL */}
          {lastGenerated && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-5">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="font-semibold text-green-800 flex items-center gap-2">
                    <ShieldCheck size={18} /> Certificate Ready
                  </p>
                  <p className="text-sm text-green-700 mt-1">
                    {lastGenerated.StudentName} •{" "}
                    {TYPE_LABELS[lastGenerated.CertificateType] ||
                      lastGenerated.CertificateType}
                  </p>
                  <p className="font-mono text-sm mt-2 bg-white inline-block px-2 py-1 rounded border">
                    {lastGenerated.CertificateNumber}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openCertificate(lastGenerated)}
                    className="bg-white border px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-50"
                  >
                    <Eye size={15} /> View
                  </button>
                  <button
                    onClick={() => downloadCertificate(lastGenerated, "pdf")}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-green-700"
                  >
                    <Download size={15} /> Download
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= DETAILS MODAL ================= */}
      {selectedCert && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setSelectedCert(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl">
              <div>
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Award className="text-amber-500" size={20} />
                  Certificate Details
                </h2>
                <p className="font-mono text-xs text-gray-500 mt-0.5">
                  {selectedCert.CertificateNumber}
                </p>
              </div>
              <button
                onClick={() => setSelectedCert(null)}
                className="p-2 rounded-lg hover:bg-gray-100"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Status + actions */}
              <div className="flex items-center justify-between flex-wrap gap-3">
                <StatusBadge status={selectedCert.Status} />
                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={() => openCertificate(selectedCert)}
                    className="border px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-50"
                  >
                    <Eye size={15} /> Open
                  </button>
                  <button
                    onClick={() => downloadCertificate(selectedCert, "pdf")}
                    disabled={!selectedCert.HasPdf}
                    className="border px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-gray-50 disabled:opacity-40"
                  >
                    <Download size={15} /> PDF
                  </button>
                  <button
                    onClick={() => deleteCertificate(selectedCert)}
                    disabled={deletingId === selectedCert.CertificateId}
                    className="border border-red-200 bg-red-50 text-red-700 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-red-100 disabled:opacity-50"
                  >
                    {deletingId === selectedCert.CertificateId ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Trash2 size={15} />
                    )}
                    Delete
                  </button>
                  {selectedCert.Status === "Issued" ? (
                    <button
                      onClick={() => updateStatus(selectedCert, "Revoked")}
                      disabled={statusUpdating}
                      className="bg-red-50 text-red-700 border border-red-200 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-red-100 disabled:opacity-60"
                    >
                      {statusUpdating ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Ban size={15} />
                      )}
                      Revoke
                    </button>
                  ) : (
                    <button
                      onClick={() => updateStatus(selectedCert, "Issued")}
                      disabled={statusUpdating}
                      className="bg-green-50 text-green-700 border border-green-200 px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-green-100 disabled:opacity-60"
                    >
                      {statusUpdating ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <BadgeCheck size={15} />
                      )}
                      Restore
                    </button>
                  )}
                </div>
              </div>

              {/* Info grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 text-sm">
                {[
                  ["Student Name", selectedCert.StudentName],
                  ["Father's Name", (selectedCert as any).FathersName || "—"],
                  ["Registration No.", selectedCert.RegistrationNumber || "—"],
                  ["Student ID", String(selectedCert.StudentId)],
                  ["Email", selectedCert.EmailId || "—"],
                  ["Course", selectedCert.CourseName || "—"],
                  ["Course Duration", (selectedCert as any).CourseDuration || "—"],
                  [
                    "Certificate Type",
                    TYPE_LABELS[selectedCert.CertificateType] ||
                      selectedCert.CertificateType,
                  ],
                  ["Grade", selectedCert.Grade || "—"],
                  ["Date of Joining", formatDate(selectedCert.DateOfJoining)],
                  ["Completion Date", formatDate(selectedCert.CompletionDate)],
                  ["Issue Date", formatDate(selectedCert.IssueDate)],
                  ["Generated On", formatDateTime(selectedCert.CreatedOn)],
                  ["Generated By", selectedCert.GeneratedByName || "—"],
                ].map(([label, value]) => (
                  <div key={label as string}>
                    <p className="text-gray-500">{label}</p>
                    <p className="font-medium text-gray-900">{value}</p>
                  </div>
                ))}
              </div>

              {/* Verification hint */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800 flex items-start gap-2">
                <ShieldCheck size={16} className="mt-0.5 shrink-0" />
                <span>
                  This certificate can be publicly verified with ID{" "}
                  <span className="font-mono font-semibold">
                    {selectedCert.CertificateNumber}
                  </span>{" "}
                  on the certificate verification page.
                </span>
              </div>

              {/* Preview */}
              <div>
                <p className="text-sm font-semibold mb-2 flex items-center gap-2">
                  <CalendarDays size={15} /> Certificate Preview
                </p>
                {selectedCert.HasPdf ? (
                  <iframe
                    title="Certificate preview"
                    src={`/api/admin/certificate/download/${selectedCert.CertificateId}?format=pdf&inline=1`}
                    className="w-full h-96 border rounded-lg"
                  />
                ) : (
                  <div className="border rounded-lg p-8 text-center text-gray-500 text-sm">
                    <FileText size={28} className="mx-auto mb-2 text-gray-300" />
                    PDF preview not available — download the DOCX file instead.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
