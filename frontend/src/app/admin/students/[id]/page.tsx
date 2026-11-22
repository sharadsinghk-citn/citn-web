"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  User,
  FileText,
  DollarSign,
  BookOpen,
  Calendar,
  Award,
  Download,
  Eye,
  Edit,
  Trash2,
  Loader2,
  Mail,
  Phone,
  MapPin,
  GraduationCap,
  Clock,
  FileDown,
  AlertCircle,
  XCircle,
  Plus,
  MessageSquareShare,
} from "lucide-react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";

// Types
interface Student {
  StudentId: number;
  StudentFirstName: string;
  StudentLastName?: string;
  RegistrationNumber: string;
  Gender: string;
  Dob: string;
  Religion?: string;
  Caste?: string;
  FathersName: string;
  FathersMobileNo: string;
  MothersName?: string;
  MothersMobileNo?: string;
  BranchName?: string;
  Address: string;
  City: string;
  State: string;
  Country: string;
  Pincode: string;
  ContactNo: string;
  EmailId?: string;
  HighestQualification?: string;
  QualificationYear?: string;
  Percentage?: string;
  RegistratoinFee?: number;
  ReferenceBy?: string;
  Status: number;
  Active: number;
  ProfileImage?: string;
  DocumentImage?: string;
  CreatedOn: string;
}

interface Course {
  CourseId: number;
  CourseName: string;
  CourseDuration: number;
  CourseFees: number;
  AssignedOn: string;
}

interface Payment {
  StudentCourseFeesId: number;
  CourseId: number;
  CourseName: string;
  CourseFees: number;
  Discount: number;
  ModeofPayment: string;
  InstallmentNo: number;
  ReceivedDate: string;
  RecievedBy: string;
  ChequeNo?: string;
}

interface FeeSummary {
  TotalFee: number;
  TotalPaid: number;
  PendingFee: number;
  LastPaymentDate: string | null;
}

interface Attendance {
  AttendanceId: number;
  AttendanceDate: string;
  CourseId: number;
  CourseName: string;
  Checked: boolean;
  CheckInTime?: string;
  CheckOutTime?: string;
}

interface Mark {
  MarksId: number;
  ExamId: number;
  ExamName: string;
  CourseId: number;
  CourseName: string;
  TheoryObtainMarks: number;
  PracticaObtainMarks: number;
  AssignmentObtainMarks: number;
  VivaObtainMarks: number;
  Percentage: string;
  Grade: string;
  ExamDate: string;
  CheckedBy: string;
}

interface Document {
  type: string;
  name: string;
  url: string;
  uploadedAt: string;
}

type TabType = "overview" | "fees" | "attendance" | "marks" | "courses" | "documents" | "communications";

export default function ViewStudentPage() {
  const router = useRouter();
  const params = useParams();
  const studentId = params?.id as string;


  // States
  const [reportOpen, setReportOpen] = useState(false);
const reportRef = useRef<HTMLDivElement | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [feeSummary, setFeeSummary] = useState<FeeSummary | null>(null);
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [documentUrl, setDocumentUrl] = useState<string | null>(null);
  
  const [loading, setLoading] = useState({
    student: true,
    courses: false,
    fees: false,
    attendance: false,
    marks: false,
    documents: false,
  });
  
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [commHistory, setCommHistory] = useState<{
    queueJobs: any[];
    deliveryLogs: any[];
    preferences: any[];
  }>({ queueJobs: [], deliveryLogs: [], preferences: [] });
  const [loadingComm, setLoadingComm] = useState(false);

  const loadCommunicationsHistory = useCallback(async () => {
    if (!studentId) return;
    setLoadingComm(true);
    try {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const res = await fetch(
        `/api/admin/communication/history/student/${studentId}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          cache: "no-store",
        }
      );
      if (res.ok) {
        const data = await res.json();
        setCommHistory({
          queueJobs: data.records || [],
          deliveryLogs: [],
          preferences: data.preferences || [],
        });
      }
    } catch {
      // non-fatal
    } finally {
      setLoadingComm(false);
    }
  }, [studentId]);

  useEffect(() => {
    if (activeTab === "communications") {
      loadCommunicationsHistory();
    }
  }, [activeTab, loadCommunicationsHistory]);

  // Fetch student data with better error handling
  const fetchStudentData = useCallback(async () => {
    if (!studentId) {
      setErrors({ general: "Student ID is missing" });
      return;
    }

    try {
      setErrors({});

      // The seven data groups below are independent of each other —
      // they are fetched in parallel (previously sequential, which was
      // measured at ~2.6x slower network time; see docs/PERFORMANCE.md
      // Phase 4). Each keeps its own error handling and loading state.

      // 1. Student basic info (main data)
      const loadStudent = async () => {
      try {
        setLoading(prev => ({ ...prev, student: true }));
        const studentRes = await fetch(`/api/student/${studentId}`);
        
        if (!studentRes.ok) {
          // Try alternative endpoint
          const altRes = await fetch(`/api/admin/students/${studentId}`);
          if (altRes.ok) {
            const studentData = await altRes.json();
            setStudent(studentData);
          } else {
            throw new Error(`Failed to fetch student (${studentRes.status})`);
          }
        } else {
          const studentData = await studentRes.json();
          setStudent(studentData);
        }
      } catch (err: any) {
        console.error("Student fetch error:", err);
        setErrors(prev => ({ ...prev, student: "Failed to load student information" }));
        toast.error("Failed to load student information");
      } finally {
        setLoading(prev => ({ ...prev, student: false }));
      }
      };

      // 2. Student courses
      const loadCourses = async () => {
      try {
        setLoading(prev => ({ ...prev, courses: true }));
        const coursesRes = await fetch(`/api/student/courses/${studentId}`);
        if (coursesRes.ok) {
          const coursesData = await coursesRes.json();
          setCourses(Array.isArray(coursesData) ? coursesData : []);
        } else {
          setCourses([]);
        }
      } catch (err) {
        console.error("Courses fetch error:", err);
        setCourses([]);
      } finally {
        setLoading(prev => ({ ...prev, courses: false }));
      }
      };

      // 3. Fee data
      const loadFees = async () => {
      try {
        setLoading(prev => ({ ...prev, fees: true }));
        const [paymentsRes, summaryRes] = await Promise.allSettled([
          fetch(`/api/fees/installments/${studentId}`),
          fetch(`/api/fees/summary/${studentId}`)
        ]);

        // Handle payments
        if (paymentsRes.status === 'fulfilled' && paymentsRes.value.ok) {
          const paymentsData = await paymentsRes.value.json();
          setPayments(Array.isArray(paymentsData) ? paymentsData : []);
        } else {
          setPayments([]);
        }

        // Handle summary
        if (summaryRes.status === 'fulfilled' && summaryRes.value.ok) {
          const summaryData = await summaryRes.value.json();
          setFeeSummary(summaryData);
        } else {
          setFeeSummary({
            TotalFee: 0,
            TotalPaid: 0,
            PendingFee: 0,
            LastPaymentDate: null
          });
        }
      } catch (err) {
        console.error("Fees fetch error:", err);
        setPayments([]);
        setFeeSummary({
          TotalFee: 0,
          TotalPaid: 0,
          PendingFee: 0,
          LastPaymentDate: null
        });
      } finally {
        setLoading(prev => ({ ...prev, fees: false }));
      }
      };

      // 4. Attendance
      const loadAttendance = async () => {
      try {
        setLoading(prev => ({ ...prev, attendance: true }));
        const attendanceRes = await fetch(`/api/student/${studentId}/attendance`);
        if (attendanceRes.ok) {
          const attendanceData = await attendanceRes.json();
          setAttendance(Array.isArray(attendanceData) ? attendanceData : []);
        } else {
          setAttendance([]);
        }
      } catch (err) {
        console.error("Attendance fetch error:", err);
        setAttendance([]);
      } finally {
        setLoading(prev => ({ ...prev, attendance: false }));
      }
      };

      // 5. Marks
      const loadMarks = async () => {
      try {
        setLoading(prev => ({ ...prev, marks: true }));
        const marksRes = await fetch(`/api/student/${studentId}/marks`);
        if (marksRes.ok) {
          const marksData = await marksRes.json();
          setMarks(Array.isArray(marksData) ? marksData : []);
        } else {
          setMarks([]);
        }
      } catch (err) {
        console.error("Marks fetch error:", err);
        setMarks([]);
      } finally {
        setLoading(prev => ({ ...prev, marks: false }));
      }
      };

      // 6. Photo
      const loadPhoto = async () => {
      try {
        const photoRes = await fetch(`/api/admin/students/${studentId}/photo`);
        if (photoRes.ok) {
          const blob = await photoRes.blob();
          setPhotoUrl(URL.createObjectURL(blob));
        }
      } catch (err) {
        console.error("Photo fetch error:", err);
      }
      };

      // 7. Document
      const loadDocument = async () => {
      try {
        const docRes = await fetch(`/api/admin/students/${studentId}/document`);
        if (docRes.ok) {
          const blob = await docRes.blob();
          const url = URL.createObjectURL(blob);
          setDocumentUrl(url);
          setDocuments([{
            type: "student_document",
            name: `Document_${studentId}.pdf`,
            url,
            uploadedAt: new Date().toISOString(),
          }]);
        }
      } catch (err) {
        console.error("Document fetch error:", err);
        setDocuments([]);
      }
      };

      await Promise.allSettled([
        loadStudent(),
        loadCourses(),
        loadFees(),
        loadAttendance(),
        loadMarks(),
        loadPhoto(),
        loadDocument(),
      ]);

    } catch (err) {
      console.error("Overall fetch error:", err);
      setErrors({ general: "Failed to load student data. Please try again." });
      toast.error("Failed to load student data");
    }
  }, [studentId]);

  useEffect(() => {
    if (studentId) {
      fetchStudentData();
    }
  }, [studentId, fetchStudentData]);


  

  // Handle delete student
  const handleDeleteMark = async (marksId: number) => {
    if (!confirm("Delete this exam marks record?")) return;
    try {
      const res = await fetch(`/api/admin/marks/${marksId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || "Failed to delete marks");
      }
      toast.success("Marks deleted successfully");
      setMarks((prev) => prev.filter((m) => m.MarksId !== marksId));
    } catch (err: any) {
      toast.error(err.message || "Failed to delete marks");
    }
  };

  // Handle delete student
  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this student? This action cannot be undone.")) {
      return;
    }

    try {
      const res = await fetch(`/api/student/${studentId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast.success("Student deleted successfully");
        router.push("/admin/students");
      } else {
        const data = await res.json();
        throw new Error(data.message || "Failed to delete student");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to delete student");
    }
  };


function openPDF(section = "all") {
  window.open(`/api/admin/student-report/${studentId}?sections=${section}`, "_blank");
}

  // Handle download receipt
  const handleDownloadReceipt = (paymentId: number) => {
    window.open(`/api/fees/receipt/${paymentId}`, "_blank");
  };

  // Calculate attendance percentage
  const calculateAttendancePercentage = () => {
    if (attendance.length === 0) return 0;
    const presentDays = attendance.filter(a => a.Checked).length;
    return Math.round((presentDays / attendance.length) * 100);
  };

  // Calculate average percentage
  const calculateAveragePercentage = () => {
    if (marks.length === 0) return 0;
    const total = marks.reduce((sum, mark) => {
      const perc = parseFloat(mark.Percentage || "0");
      return sum + (isNaN(perc) ? 0 : perc);
    }, 0);
    return Math.round(total / marks.length);
  };

  // Format date
  const formatDate = (dateString: string | null) => {
    if (!dateString) return "—";
    try {
      return new Date(dateString).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "Invalid date";
    }
  };

  // Calculate total paid
  const totalPaid = payments.reduce(
    (sum, payment) => sum + (payment.CourseFees || 0) - (payment.Discount || 0),
    0
  );

  // Calculate pending fees from payments if no summary
  const pendingFees = feeSummary?.PendingFee || 
    (courses.reduce((sum, course) => sum + (course.CourseFees || 0), 0) - totalPaid);

    useEffect(() => {
  const handleClickOutside = (e: MouseEvent) => {
    if (reportRef.current && !reportRef.current.contains(e.target as Node)) {
      setReportOpen(false);
    }
  };

  document.addEventListener("mousedown", handleClickOutside);

  return () => {
    document.removeEventListener("mousedown", handleClickOutside);
  };
}, []);

  // Loading state
  if (loading.student && !student) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-12 w-12 animate-spin mx-auto text-blue-600" />
          <p className="mt-4 text-gray-600">Loading student information...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (errors.general && !student) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md">
          <XCircle className="h-12 w-12 text-red-500 mx-auto" />
          <h3 className="mt-4 text-lg font-semibold text-gray-900">Error Loading Student</h3>
          <p className="mt-2 text-gray-600">{errors.general}</p>
          <div className="mt-6 space-y-3">
            <button
              onClick={fetchStudentData}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Retry
            </button>
            <button
              onClick={() => router.push("/admin/students")}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Back to Students
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <User className="h-12 w-12 text-gray-400 mx-auto" />
          <h3 className="mt-4 text-lg font-semibold text-gray-900">Student Not Found</h3>
          <p className="mt-2 text-gray-600">The student you're looking for doesn't exist or has been deleted.</p>
          <button
            onClick={() => router.push("/admin/students")}
            className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Back to Students
          </button>
        </div>
      </div>
    );
  }

  // Stats
  const stats = [
    {
      label: "Courses Enrolled",
      value: courses.length,
      icon: BookOpen,
      color: "text-blue-600 bg-blue-50",
      loading: loading.courses,
    },
    {
      label: "Total Paid",
      value: `₹${totalPaid.toLocaleString("en-IN")}`,
      icon: DollarSign,
      color: "text-green-600 bg-green-50",
      loading: loading.fees,
    },
    {
      label: "Pending Fees",
      value: `₹${Math.max(pendingFees, 0).toLocaleString("en-IN")}`,
      icon: AlertCircle,
      color: pendingFees > 0 ? "text-orange-600 bg-orange-50" : "text-green-600 bg-green-50",
      loading: loading.fees,
    },
    {
      label: "Attendance",
      value: `${calculateAttendancePercentage()}%`,
      icon: Calendar,
      color: calculateAttendancePercentage() >= 75 ? "text-purple-600 bg-purple-50" : "text-orange-600 bg-orange-50",
      loading: loading.attendance,
    },
    {
      label: "Avg. Percentage",
      value: `${calculateAveragePercentage()}%`,
      icon: Award,
      color: calculateAveragePercentage() >= 60 ? "text-indigo-600 bg-indigo-50" : "text-orange-600 bg-orange-50",
      loading: loading.marks,
    },
    {
      label: "Status",
      value: student.Active === 1 ? "Active" : "Inactive",
      icon: User,
      color: student.Active === 1 ? "text-green-600 bg-green-50" : "text-red-600 bg-red-50",
    },
  ];

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <ToastContainer position="top-right" autoClose={5000} />
      
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.back()}
              className="p-2 rounded-lg hover:bg-gray-100"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {student.StudentFirstName} {student.StudentLastName}
              </h1>
              <p className="text-gray-600">
                {student.RegistrationNumber} • {student.Gender} • 
                <span className={`ml-2 px-2 py-0.5 rounded-full text-xs font-medium ${
                  student.Active === 1 
                    ? "bg-green-100 text-green-800" 
                    : "bg-red-100 text-red-800"
                }`}>
                  {student.Active === 1 ? "Active" : "Inactive"}
                </span>
              </p>
            </div>
          </div>

          <div className="flex gap-2">
<div className="relative" ref={reportRef}>

<button
onClick={() => setReportOpen(!reportOpen)}
className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
>
<FileDown className="h-4 w-4"/>
Export Report
</button>

{reportOpen && (
<div className="absolute right-0 mt-2 w-52 bg-white border rounded-lg shadow-lg z-50">

<button
onClick={() => {openPDF("registration"); setReportOpen(false);}}
className="w-full text-left px-4 py-2 hover:bg-gray-100"
>
Registration
</button>

<button
onClick={() => {openPDF("courses"); setReportOpen(false);}}
className="w-full text-left px-4 py-2 hover:bg-gray-100"
>
Courses
</button>

<button
onClick={() => {window.open(`/api/fees/receipt/history/${studentId}`, "_blank"); setReportOpen(false);}}
className="w-full text-left px-4 py-2 hover:bg-gray-100"
>
Fees
</button>

<button
onClick={() => {openPDF("marks"); setReportOpen(false);}}
className="w-full text-left px-4 py-2 hover:bg-gray-100"
>
Marks
</button>

<button
onClick={() => {openPDF("attendance"); setReportOpen(false);}}
className="w-full text-left px-4 py-2 hover:bg-gray-100"
>
Attendance
</button>

<button
onClick={() => {openPDF("all"); setReportOpen(false);}}
className="w-full text-left px-4 py-2 hover:bg-gray-100 font-semibold"
>
Full Report
</button>

</div>
)}

</div>
            <Link
              href={`/admin/students/${studentId}/edit`}
              className="flex items-center gap-2 px-4 py-2 bg-white border rounded-lg hover:bg-gray-50"
            >
              <Edit className="h-4 w-4" />
              Edit
            </Link>
            <button
              onClick={handleDelete}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {/* Left Column - Profile & Stats */}
        <div className="lg:col-span-1 space-y-6">
          {/* Profile Card */}
          <div className="bg-white rounded-xl shadow p-6">
            <div className="flex flex-col items-center">
              <div className="relative w-32 h-32  overflow-hidden border-4 border-white shadow-lg">
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={student.StudentFirstName}
                 
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gray-200 flex items-center justify-center">
                    <User className="h-16 w-16 text-gray-400" />
                  </div>
                )}
              </div>
              
              <div className="mt-4 text-center">
                <h2 className="text-xl font-bold text-gray-900">
                  {student.StudentFirstName} {student.StudentLastName}
                </h2>
                <p className="text-gray-600">{student.RegistrationNumber}</p>
              </div>

              {/* Contact Info */}
              <div className="mt-6 w-full space-y-3">
                {student.ContactNo && (
                  <div className="flex items-center gap-3 text-gray-700">
                    <Phone className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate">{student.ContactNo}</span>
                  </div>
                )}
                {student.EmailId && (
                  <div className="flex items-center gap-3 text-gray-700">
                    <Mail className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate text-sm">{student.EmailId}</span>
                  </div>
                )}
                {student.Address && (
                  <div className="flex items-start gap-3 text-gray-700">
                    <MapPin className="h-4 w-4 flex-shrink-0 mt-0.5" />
                    <span className="text-sm line-clamp-2">{student.Address}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
<div className=" grid lg:grid-cols-2 gap-3">
          {/* Quick Stats */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Quick Stats</h3>
            <div className="space-y-3">
              {stats.map((stat, idx) => (
                <div key={idx} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-lg ${stat.color}`}>
                      <stat.icon className="h-4 w-4" />
                    </div>
                    <span className="text-sm text-gray-600">{stat.label}</span>
                  </div>
                  {stat.loading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                  ) : (
                    <span className="font-semibold text-gray-900">{stat.value}</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="bg-white rounded-xl shadow p-6">
            <h3 className="font-semibold text-gray-900 mb-4">Quick Actions</h3>
            <div className="space-y-10">
              <Link
                href={`/admin/students/${studentId}/fee-history`}
                className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
              >
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-green-600" />
                  <span>Fees History</span>
                </div>
                <span className="text-sm text-gray-400">→</span>
              </Link>
              <button
              onClick={() => window.location.href = `/admin/fees/collect?studentId=${studentId}`}
                className="w-full flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
              >
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-blue-600" />
                  <span>Collect Fees</span>
                </div>
                <span className="text-sm text-gray-400">→</span>
              </button>
              <Link
                href={`/admin/marks?studentId=${studentId}`}
                className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
              >
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-purple-600" />
                  <span>Upload / Update Marks</span>
                </div>
                <span className="text-sm text-gray-400">→</span>
              </Link>
              <button
                onClick={() => setActiveTab("marks")}
                className="w-full flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
              >
                <div className="flex items-center gap-2">
                  <Eye className="h-4 w-4 text-indigo-600" />
                  <span>View Marks</span>
                </div>
                <span className="text-sm text-gray-400">→</span>
              </button>
            </div>
          </div>
          </div>
        </div>

        {/* Right Column - Content */}
        <div className="lg:col-span-3 space-y-6">
          {/* Tabs */}
          <div className="bg-white rounded-xl shadow">
            <div className="border-b">
              <nav className="flex overflow-x-auto">
                {[
                  { id: "overview", label: "Overview", icon: User },
                  { id: "courses", label: "Courses", icon: BookOpen },
                  { id: "attendance", label: "Attendance", icon: Calendar },
                  { id: "marks", label: "Marks", icon: Award },
                  { id: "documents", label: "Documents", icon: FileText },
                  { id: "communications", label: "Communications", icon: MessageSquareShare },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as TabType)}
                    className={`flex items-center gap-2 px-4 py-3 border-b-2 font-medium whitespace-nowrap ${
                      activeTab === tab.id
                        ? "border-blue-600 text-blue-600"
                        : "border-transparent text-gray-500 hover:text-gray-700"
                    }`}
                  >
                    <tab.icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                ))}
              </nav>
            </div>

            {/* Tab Content */}
            <div className="p-6">
              {/* Overview Tab */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  {/* Personal Information */}
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Personal Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <InfoItem label="Date of Birth" value={formatDate(student.Dob)} />
                      <InfoItem label="Religion" value={student.Religion || "—"} />
                      <InfoItem label="Caste" value={student.Caste || "—"} />
                      <InfoItem label="Father's Name" value={student.FathersName} />
                      <InfoItem label="Father's Contact" value={student.FathersMobileNo} />
                      <InfoItem label="Mother's Name" value={student.MothersName || "—"} />
                      <InfoItem label="Registration Date" value={formatDate(student.CreatedOn)} />
                      <InfoItem label="Reference" value={student.ReferenceBy || "—"} />
                    </div>
                  </div>

                  {/* Education Information */}
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Education Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <InfoItem label="Highest Qualification" value={student.HighestQualification || "—"} />
                      <InfoItem label="Qualification Year" value={student.QualificationYear || "—"} />
                      <InfoItem label="Percentage" value={student.Percentage || "—"} />
                    </div>
                  </div>

                  {/* Address Information */}
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Address Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <InfoItem label="Address" value={student.Address} />
                      <InfoItem label="City" value={student.City} />
                      <InfoItem label="State" value={student.State} />
                      <InfoItem label="Country" value={student.Country} />
                      <InfoItem label="Pincode" value={student.Pincode} />
                      <InfoItem label="Branch" value={student.BranchName || "—"} />
                    </div>
                  </div>
                </div>
              )}

              {/* Fees Tab */}
              {activeTab === "fees" && (
                <div className="space-y-6">
                  {/* Fee Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <StatCard
                      label="Total Course Fees"
                      value={`₹${courses.reduce((sum, course) => sum + (course.CourseFees || 0), 0).toLocaleString("en-IN")}`}
                      color="bg-blue-50 text-blue-700"
                      loading={loading.courses}
                    />
                    <StatCard
                      label="Total Paid"
                      value={`₹${totalPaid.toLocaleString("en-IN")}`}
                      color="bg-green-50 text-green-700"
                      loading={loading.fees}
                    />
                    <StatCard
                      label="Pending Fees"
                      value={`₹${Math.max(pendingFees, 0).toLocaleString("en-IN")}`}
                      color={pendingFees > 0 ? "bg-orange-50 text-orange-700" : "bg-green-50 text-green-700"}
                      loading={loading.fees}
                    />
                  </div>

                  {/* Payment History */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900">Payment History</h3>
                      {loading.fees ? (
                        <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                      ) : (
                        <span className="text-sm text-gray-500">
                          {payments.length} payment{payments.length !== 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    
                    {loading.fees ? (
                      <div className="text-center py-8">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
                        <p className="mt-2 text-gray-600">Loading payment history...</p>
                      </div>
                    ) : payments.length === 0 ? (
                      <EmptyState
                        icon={DollarSign}
                        title="No Payment History"
                        description="No payment records found for this student"
                      />
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="bg-gray-50">
                              <th className="p-3 text-left text-sm font-medium text-gray-700">Date</th>
                              <th className="p-3 text-left text-sm font-medium text-gray-700">Course</th>
                              <th className="p-3 text-left text-sm font-medium text-gray-700">Amount</th>
                              <th className="p-3 text-left text-sm font-medium text-gray-700">Mode</th>
                              <th className="p-3 text-left text-sm font-medium text-gray-700">Inst#</th>
                              <th className="p-3 text-left text-sm font-medium text-gray-700">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y">
                            {payments.map((payment) => (
                              <tr key={payment.StudentCourseFeesId} className="hover:bg-gray-50">
                                <td className="p-3">{formatDate(payment.ReceivedDate)}</td>
                                <td className="p-3">{payment.CourseName || `Course #${payment.CourseId}`}</td>
                                <td className="p-3 font-medium">
                                  ₹{(payment.CourseFees - (payment.Discount || 0)).toLocaleString("en-IN")}
                                </td>
                                <td className="p-3">{payment.ModeofPayment}</td>
                                <td className="p-3">#{payment.InstallmentNo}</td>
                                <td className="p-3">
                                  <button
                                    onClick={() => handleDownloadReceipt(payment.StudentCourseFeesId)}
                                    className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800"
                                  >
                                    <Download className="h-4 w-4" />
                                    Receipt
                                  </button>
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

              {/* Courses Tab */}
              {activeTab === "courses" && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Enrolled Courses</h3>
                    {loading.courses ? (
                      <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                    ) : (
                      <span className="text-sm text-gray-500">
                        {courses.length} course{courses.length !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  
                  {loading.courses ? (
                    <div className="text-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
                      <p className="mt-2 text-gray-600">Loading courses...</p>
                    </div>
                  ) : courses.length === 0 ? (
                    <EmptyState
                      icon={BookOpen}
                      title="No Courses Enrolled"
                      description="This student is not enrolled in any courses"
                      action={
                        <Link
                          href={`/admin/students/${studentId}/assign-courses`}
                          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          Assign Courses
                        </Link>
                      }
                    />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {courses.map((course) => (
                        <div
                          key={course.CourseId}
                          className="border rounded-lg p-4 hover:bg-gray-50"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="font-semibold text-gray-900">{course.CourseName}</h4>
                              <div className="mt-2 space-y-1 text-sm text-gray-600">
                                <div className="flex items-center gap-2">
                                  <DollarSign className="h-3 w-3" />
                                  <span>Fees: ₹{course.CourseFees?.toLocaleString("en-IN") || "0"}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Clock className="h-3 w-3" />
                                  <span>Duration: {course.CourseDuration || "0"} months</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Calendar className="h-3 w-3" />
                                  <span>Enrolled: {formatDate(course.AssignedOn)}</span>
                                </div>
                              </div>
                            </div>
                            <Link
                              href={`/admin/courses/${course.CourseId}`}
                              className="text-sm text-blue-600 hover:text-blue-800"
                            >
                              View →
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Attendance Tab */}
              {activeTab === "attendance" && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">Attendance Record</h3>
                      <p className="text-sm text-gray-500">
                        {calculateAttendancePercentage()}% attendance rate
                      </p>
                    </div>
                    {loading.attendance ? (
                      <Loader2 className="h-4 w-4 animate-spin text-gray-400" />
                    ) : (
                      <span className="text-sm text-gray-500">
                        {attendance.length} record{attendance.length !== 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                  
                  {loading.attendance ? (
                    <div className="text-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
                      <p className="mt-2 text-gray-600">Loading attendance...</p>
                    </div>
                  ) : attendance.length === 0 ? (
                    <EmptyState
                      icon={Calendar}
                      title="No Attendance Records"
                      description="No attendance records found for this student"
                    />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="bg-gray-50">
                            <th className="p-3 text-left text-sm font-medium text-gray-700">Date</th>
                            <th className="p-3 text-left text-sm font-medium text-gray-700">Course</th>
                            <th className="p-3 text-left text-sm font-medium text-gray-700">Status</th>
                            <th className="p-3 text-left text-sm font-medium text-gray-700">Check-in</th>
                            <th className="p-3 text-left text-sm font-medium text-gray-700">Check-out</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {attendance.map((record) => (
                            <tr key={record.AttendanceId} className="hover:bg-gray-50">
                              <td className="p-3">{formatDate(record.AttendanceDate)}</td>
                              <td className="p-3">{record.CourseName || `Course #${record.CourseId}`}</td>
                              <td className="p-3">
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                  record.Checked
                                    ? "bg-green-100 text-green-800"
                                    : "bg-red-100 text-red-800"
                                }`}>
                                  {record.Checked ? "Present" : "Absent"}
                                </span>
                              </td>
                              <td className="p-3">{record.CheckInTime || "—"}</td>
                              <td className="p-3">{record.CheckOutTime || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Marks Tab */}
              {activeTab === "marks" && (
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">Academic Performance</h3>
                      <p className="text-sm text-gray-500">
                        Average: {calculateAveragePercentage()}% •{" "}
                        {loading.marks ? (
                          <Loader2 className="inline h-3.5 w-3.5 animate-spin text-gray-400" />
                        ) : (
                          `${marks.length} exam${marks.length !== 1 ? "s" : ""}`
                        )}
                      </p>
                    </div>
                    <Link
                      href={`/admin/marks?studentId=${studentId}`}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
                    >
                      <Plus className="h-4 w-4" />
                      Upload / Update Marks
                    </Link>
                  </div>
                  
                  {loading.marks ? (
                    <div className="text-center py-8">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-blue-600" />
                      <p className="mt-2 text-gray-600">Loading marks...</p>
                    </div>
                  ) : marks.length === 0 ? (
                    <EmptyState
                      icon={Award}
                      title="No Marks Records"
                      description="No marks records found for this student"
                      action={
                        <Link
                          href={`/admin/marks?studentId=${studentId}`}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
                        >
                          <Plus className="h-4 w-4" />
                          Upload Marks
                        </Link>
                      }
                    />
                  ) : (
                    <div className="space-y-4">
                      {marks.map((mark) => (
                        <div key={mark.MarksId} className="border rounded-lg p-4">
                          <div className="flex justify-between items-start mb-3">
                            <div>
                              <h4 className="font-semibold text-gray-900">{mark.ExamName || `Exam #${mark.ExamId}`}</h4>
                              <p className="text-sm text-gray-600">{mark.CourseName || `Course #${mark.CourseId}`}</p>
                            </div>
                            <div className="flex items-start gap-3">
                              <div className="text-right">
                                <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-medium">
                                  {mark.Grade || "—"}
                                </span>
                                <p className="text-sm text-gray-600 mt-1">{mark.Percentage || "0"}%</p>
                              </div>
                              <div className="flex items-center gap-1">
                                <Link
                                  href={`/admin/marks?studentId=${studentId}&courseId=${mark.CourseId}&examId=${mark.ExamId}`}
                                  title="Edit Marks"
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                                >
                                  <Edit className="h-4 w-4" />
                                </Link>
                                <button
                                  onClick={() => handleDeleteMark(mark.MarksId)}
                                  title="Delete Marks"
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                          
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <MarksItem label="Theory" value={mark.TheoryObtainMarks || 0} />
                            <MarksItem label="Practical" value={mark.PracticaObtainMarks || 0} />
                            <MarksItem label="Assignment" value={mark.AssignmentObtainMarks || 0} />
                            <MarksItem label="Viva" value={mark.VivaObtainMarks || 0} />
                          </div>
                          
                          <div className="mt-3 pt-3 border-t text-sm text-gray-500 flex justify-between">
                            <span>Exam Date: {formatDate(mark.ExamDate)}</span>
                            <span>Checked by: {mark.CheckedBy || "—"}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Documents Tab */}
              {activeTab === "documents" && (
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Student Documents</h3>
                    <span className="text-sm text-gray-500">
                      {documents.length} document{documents.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  
                  {documents.length === 0 ? (
                    <EmptyState
                      icon={FileText}
                      title="No Documents Uploaded"
                      description="No documents have been uploaded for this student"
                    />
                  ) : (
                    <div className="space-y-4">
                      {documents.map((doc, idx) => (
                        <div key={idx} className="border rounded-lg p-4 hover:bg-gray-50">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-blue-50 rounded-lg">
                                <FileText className="h-6 w-6 text-blue-600" />
                              </div>
                              <div>
                                <h4 className="font-medium text-gray-900">{doc.name}</h4>
                                <p className="text-sm text-gray-500">
                                  Uploaded: {formatDate(doc.uploadedAt)}
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <a
                                href={doc.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1 text-sm border rounded-lg hover:bg-gray-100"
                              >
                                <Eye className="h-4 w-4 inline mr-1" />
                                View
                              </a>
                              <a
                                href={doc.url}
                                download
                                className="px-3 py-1 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                              >
                                <Download className="h-4 w-4 inline mr-1" />
                                Download
                              </a>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Communications History Tab */}
              {activeTab === "communications" && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">
                        Student &amp; Guardian Communication Audit Trail
                      </h3>
                      <p className="text-xs text-gray-500">
                        Complete WhatsApp &amp; SMS history, registration welcome alerts, fee reminders, and channel consent status
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={loadCommunicationsHistory}
                        className="px-3 py-1.5 text-xs border rounded-lg hover:bg-gray-50"
                      >
                        Refresh Logs
                      </button>
                      <Link
                        href="/admin/communications?tab=individual"
                        className="px-3 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                      >
                        Send Message
                      </Link>
                    </div>
                  </div>

                  {loadingComm ? (
                    <div className="py-8 text-center">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto text-blue-600" />
                    </div>
                  ) : commHistory.queueJobs.length === 0 ? (
                    <EmptyState
                      icon={MessageSquareShare}
                      title="No Messages Sent Yet"
                      description="Messages dispatched to this student or their guardian will appear here with channel and delivery status."
                    />
                  ) : (
                    <div className="overflow-x-auto border rounded-lg">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 text-gray-600 uppercase">
                          <tr>
                            <th className="px-3 py-2.5">Date</th>
                            <th className="px-3 py-2.5">Recipient</th>
                            <th className="px-3 py-2.5">Channel</th>
                            <th className="px-3 py-2.5">Category</th>
                            <th className="px-3 py-2.5">Status</th>
                            <th className="px-3 py-2.5">Message</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {commHistory.queueJobs.map((job: any) => (
                            <tr key={job.Id} className="hover:bg-gray-50">
                              <td className="px-3 py-2.5 whitespace-nowrap text-gray-500">
                                {formatDate(job.SentAt || job.CreatedAt)}
                              </td>
                              <td className="px-3 py-2.5 font-medium text-gray-900">
                                {job.RecipientType} ({job.RecipientPhone})
                              </td>
                              <td className="px-3 py-2.5 font-semibold">
                                {job.Channel}
                              </td>
                              <td className="px-3 py-2.5 text-gray-600">
                                {job.CampaignName || job.PurposeCategory || "DIRECT"}
                              </td>
                              <td className="px-3 py-2.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                    job.Status === "ACCEPTED" || job.Status === "DELIVERED"
                                      ? "bg-green-100 text-green-800"
                                      : job.Status === "FAILED"
                                      ? "bg-red-100 text-red-700"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {job.Status}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 max-w-md truncate text-gray-600">
                                {job.MessageBody}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Helper Components
function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="font-medium text-gray-900">{value}</p>
    </div>
  );
}

function StatCard({ 
  label, 
  value, 
  color, 
  loading = false 
}: { 
  label: string; 
  value: string; 
  color: string; 
  loading?: boolean;
}) {
  return (
    <div className={`${color} rounded-lg p-4`}>
      <p className="text-sm font-medium">{label}</p>
      {loading ? (
        <div className="mt-1">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : (
        <p className="text-2xl font-bold mt-1">{value}</p>
      )}
    </div>
  );
}

function MarksItem({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="font-medium text-gray-900">{value}</p>
    </div>
  );
}

function EmptyState({ 
  icon: Icon, 
  title, 
  description, 
  action 
}: { 
  icon: any; 
  title: string; 
  description: string; 
  action?: React.ReactNode;
}) {
  return (
    <div className="text-center py-8 border rounded-lg">
      <Icon className="h-12 w-12 text-gray-300 mx-auto" />
      <h4 className="mt-2 text-lg font-semibold text-gray-900">{title}</h4>
      <p className="mt-1 text-gray-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}