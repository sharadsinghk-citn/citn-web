"use client";

import { useEffect, useState, useCallback } from "react";
import StatsCard from "@/components/admin/StatsCard";
import DataTable from "@/components/admin/DataTable";
import {
  Users,
  BookOpen,
  CreditCard,
  UserCog,
  Clock,
  Search,
  Download,
  Eye,
  Edit,
  UserX,
  BookX,
  AlertCircle,
  CheckCircle,
  XCircle,
  RefreshCw,
  Award,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

interface Student {
  StudentId: number;
  StudentFirstName: string;
  StudentLastName: string;
  RegistrationNumber: string;
  ContactNo: string;
  Email: string;
  Active: number;
  CourseId?: number;
  CourseName?: string;
  PendingFees?: number;
  LastPaymentDate?: string;
  CourseNames?: string;
}

interface DashboardStats {
  // Students
  totalStudents: number;
  activeStudents: number;
  inactiveStudents: number;
  studentsWithoutCourse: number;
  studentsWithPendingFees: number;
  
  // Courses
  totalCourses: number;
  activeCourses: number;
  inactiveCourses: number;
  webCourses: number;
  
  // Teachers
  totalTeachers: number;
  activeTeachers: number;
  teachersWithoutCourse: number;
  
  // Enrollments
  totalEnrollments: number;
  pendingEnrollments: number;
  approvedEnrollments: number;
  rejectedEnrollments: number;
  
  // Earnings
  lifetimeEarnings: number;
  currentMonthEarnings: number;
  currentYearEarnings: number;
  currentMonthPending: number;

  // Certificates
  totalCertificates: number;
  certificatesToday: number;
  certificatesThisMonth: number;
  revokedCertificates: number;
}

interface FilterState {
  status: "all" | "active" | "inactive";
  pendingFees: boolean | null;
  search: string;
  page: number;
  pageSize: number;
}

export default function AdminDashboard() {
  const router = useRouter();
  const xmas = isDecorationsActive();
  const [enrollmentPage, setEnrollmentPage] = useState(1);
  const [feesPage, setFeesPage] = useState(1);
  const PAGE_SIZE = 5;
  const pgsize = 4;
  const [stats, setStats] = useState<DashboardStats>({
    totalStudents: 0,
    activeStudents: 0,
    inactiveStudents: 0,
    studentsWithoutCourse: 0,
    studentsWithPendingFees: 0,
    totalCourses: 0,
    activeCourses: 0,
    inactiveCourses: 0,
    webCourses: 0,
    totalTeachers: 0,
    activeTeachers: 0,
    teachersWithoutCourse: 0,
    totalEnrollments: 0,
    pendingEnrollments: 0,
    approvedEnrollments: 0,
    rejectedEnrollments: 0,
    lifetimeEarnings: 0,
    currentMonthEarnings: 0,
    currentYearEarnings: 0,
    currentMonthPending: 0,
    totalCertificates: 0,
    certificatesToday: 0,
    certificatesThisMonth: 0,
    revokedCertificates: 0,
  });

  const [recentEnrollments, setRecentEnrollments] = useState<any[]>([]);
  const [pendingFees, setPendingFees] = useState<any[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState({
    stats: true,
    enrollments: true,
    fees: true,
    students: true,
  });
  const [filters, setFilters] = useState<FilterState>({
    status: "all",
    pendingFees: null,
    search: "",
    page: 1,
    pageSize: 10,
  });
  const [courses, setCourses] = useState<any[]>([]);


useEffect(() => {
  setEnrollmentPage(1);
}, [recentEnrollments.length]);

useEffect(() => {
  setFeesPage(1);
}, [pendingFees.length]);

  // Fetch all dashboard data
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(prev => ({ ...prev, stats: true, students: true, enrollments: true, fees: true }));

      // Fetch only what the dashboard actually renders.
      // Stat counts come from the single /dashboard/stats endpoint —
      // previously 3 extra full-table requests (employees, students/
      // no-course, faculty/no-course) were downloaded just for counts.
      const [
        statsRes,
        studentsRes,
        coursesRes,
        enrollmentsRes,
        pendingFeesRes,
      ] = await Promise.all([
        fetch("/api/admin/dashboard/stats").then(r => r.json()),
        fetch("/api/admin/students").then(r => r.json()),
        fetch("/api/admin/courses").then(r => r.json()),
        fetch("/api/enrollments?limit=50").then(r => r.json()),
        fetch("/api/fees/pending").then(r => r.json()),
      ]);

      // Process students data
      const studentsData = Array.isArray(studentsRes) ? studentsRes : [];
      setStudents(studentsData);
      
      // Process courses data
      const coursesData = Array.isArray(coursesRes) ? coursesRes : [];
      setCourses(coursesData);
      
      // Process enrollments
      const enrollmentsData = Array.isArray(enrollmentsRes) ? enrollmentsRes : [];
      setRecentEnrollments(enrollmentsData);
      
      // Process pending fees
      const pendingFeesData = Array.isArray(pendingFeesRes) ? pendingFeesRes : [];
      setPendingFees(pendingFeesData);

      // Calculate derived statistics (fallbacks for fields the stats
      // endpoint doesn't cover)
      const activeStudents = studentsData.filter(s => s.Active === 1).length;
      const inactiveStudents = studentsData.filter(s => s.Active === 0).length;

      const activeCourses = coursesData.filter(c => c.Active === 1).length;
      const inactiveCourses = coursesData.filter(c => c.Active === 0).length;
      const webCourses = coursesData.filter(c => c.OnWeb === 1).length;

      // Calculate pending fees students
      const studentsWithPendingFees = pendingFeesData.length;

const currentMonthPending = pendingFeesData.reduce(
  (sum: number, fee: any) =>
    sum + (fee.PendingAmount ?? fee.TotalFee ?? 0),
  0
);

      // Calculate earnings data
      const lifetimeEarnings = statsRes?.earnings?.lifetime || 0;
      const currentMonthEarnings = statsRes?.earnings?.currentMonth || 0;
      const currentYearEarnings = statsRes?.earnings?.currentYear || 0;
    

      setStats({
        totalStudents: statsRes.students?.total || studentsData.length,
        activeStudents: statsRes.students?.active || activeStudents,
        inactiveStudents: statsRes.students?.inactive || inactiveStudents,

        studentsWithoutCourse: statsRes?.studentsWithoutCourse || 0,
        studentsWithPendingFees: studentsWithPendingFees,

        totalCourses: statsRes.courses?.total || coursesData.length,
        activeCourses: statsRes.courses?.active || activeCourses,
        inactiveCourses: inactiveCourses,
        webCourses: statsRes.courses?.onWeb || webCourses,

        totalTeachers: statsRes.teachers || 0,
        activeTeachers: statsRes.teachers || 0,
        teachersWithoutCourse: statsRes?.teachersWithoutCourse || 0,

        totalEnrollments: statsRes.enrollments?.total || enrollmentsData.length,
        pendingEnrollments: statsRes.enrollments?.pending || 0,
        approvedEnrollments: statsRes.enrollments?.approved || 0,
        rejectedEnrollments: statsRes.enrollments?.rejected || 0,

        lifetimeEarnings: lifetimeEarnings,
        currentMonthEarnings: currentMonthEarnings,
        currentYearEarnings: currentYearEarnings,
        currentMonthPending: currentMonthPending,

        totalCertificates: statsRes?.certificates?.total || 0,
        certificatesToday: statsRes?.certificates?.today || 0,
        certificatesThisMonth: statsRes?.certificates?.thisMonth || 0,
        revokedCertificates: statsRes?.certificates?.revoked || 0,
      });
  
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading({
        stats: false,
        enrollments: false,
        fees: false,
        students: false,
      });
    }
  }, []);

  // Apply filters to students
  useEffect(() => {
    let result = students;

    // Apply status filter
    if (filters.status === "active") {
      result = result.filter(student => student.Active === 1);
    } else if (filters.status === "inactive") {
      result = result.filter(student => student.Active === 0);
    }

    // Apply pending fees filter
    if (filters.pendingFees !== null) {
      result = result.filter(student => {
        // Check if student has pending fees
        const hasPendingFees = pendingFees.some(fee => 
          fee.StudentName?.includes(student.StudentFirstName) || 
          fee.StudentName?.includes(student.RegistrationNumber)
        );
        return filters.pendingFees ? hasPendingFees : !hasPendingFees;
      });
    }

    // Apply search filter
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      result = result.filter(student =>
        student.StudentFirstName?.toLowerCase().includes(searchLower) ||
        student.StudentLastName?.toLowerCase().includes(searchLower) ||
        student.RegistrationNumber?.toLowerCase().includes(searchLower) ||
        student.ContactNo?.includes(searchLower) ||
        student.CourseNames?.toLowerCase().includes(searchLower)
      );
    }

    setFilteredStudents(result);
  }, [students, filters, pendingFees]);

  // Initial data fetch
  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Handle filter changes
  const handleFilterChange = (key: keyof FilterState, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  // Handle student actions
  const handleViewStudent = (student: Student) => {
    router.push(`/admin/students/${student.StudentId}`);
  };

  const handleEditStudent = (student: Student) => {
    router.push(`/admin/students`);
  };

  const handleDeleteStudent = async (student: Student) => {
    if (confirm(`Are you sure you want to delete ${student.StudentFirstName} ${student.StudentLastName}?`)) {
      try {
        await fetch(`/api/admin/student/${student.StudentId}`, {
          method: "DELETE",
        });
        fetchDashboardData(); // Refresh data
      } catch (error) {
        console.error("Error deleting student:", error);
      }
    }
  };

  // Handle download report
  const handleDownloadReport = () => {
    const dataStr = JSON.stringify(filteredStudents, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `students-report-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  // Handle add student
  const handleAddStudent = () => {
    router.push("/admin/students/add");
  };

  // Table columns for students
  const studentColumns = [
    { 
      header: "Student", 
      accessor: "StudentFirstName",
      cell: (value: string, row: Student) => (
        <div className="flex items-center space-x-3">
          <div
            className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
              xmas ? "bg-rose-100" : "bg-blue-100"
            }`}
          >
            <Users
              className={`w-4 h-4 ${xmas ? "text-[#C8102E]" : "text-blue-600"}`}
            />
          </div>
          <div>
            <div className="font-medium text-gray-900">
              {value} {row.StudentLastName || ""}
            </div>
            <div className="text-sm text-gray-500">
              {row.RegistrationNumber}
            </div>
          </div>
        </div>
      )
    },
    { 
      header: "Contact", 
      accessor: "ContactNo",
      cell: (value: string) => (
        <div className="text-sm text-gray-900">{value || "N/A"}</div>
      )
    },
    { 
      header: "Email", 
      accessor: "Email",
      cell: (value: string) => (
        <div className="text-sm text-gray-600">{value || "N/A"}</div>
      )
    },
    {
      header: "Course",
      accessor: "CourseNames",
      cell: (value: string) => (
        <div className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          value && value.trim() !== ""
            ? xmas
              ? "bg-rose-50 text-[#C8102E] ring-1 ring-rose-100"
              : "bg-blue-100 text-blue-800"
            : "bg-gray-100 text-gray-800"
        }`}>
          {value && value.trim() !== "" ? value : "No Course Assigned"}
        </div>
      )
    },
    {
      header: "Status",
      accessor: "Active",
      cell: (value: number) => (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          value === 1
            ? "bg-green-100 text-green-800"
            : "bg-red-100 text-red-800"
        }`}>
          {value === 1 ? (
            <>
              <CheckCircle className="w-3 h-3 mr-1" />
              Active
            </>
          ) : (
            <>
              <XCircle className="w-3 h-3 mr-1" />
              Inactive
            </>
          )}
        </span>
      )
    },
    {
      header: "Actions",
      accessor: "StudentId",
      cell: (value: number, row: Student) => (
        <div className="flex space-x-2">
          <button
            onClick={() => handleViewStudent(row)}
            className={`p-1 rounded ${
              xmas
                ? "text-[#C8102E] hover:text-[#8F1025] hover:bg-rose-50"
                : "text-blue-600 hover:text-blue-900 hover:bg-blue-50"
            }`}
            title="View"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleEditStudent(row)}
            className="p-1 text-green-600 hover:text-green-900 hover:bg-green-50 rounded"
            title="Edit"
          >
            <Edit className="w-4 h-4" />
          </button>
        </div>
      )
    },
  ];

  // Table columns for enrollments
  const enrollmentColumns = [
    { 
      header: "ID", 
      accessor: "EnrollmentId",
      cell: (value: number) => <span className="font-mono">#{value}</span>
    },
    { 
      header: "Student", 
      accessor: "StudentName",
      cell: (value: string) => <div className="font-medium">{value}</div>
    },
    { 
      header: "Course", 
      accessor: "CourseId",
      cell: (value: number) => {
        const course = courses.find(c => c.CourseId === value);
        return course ? course.CourseName : `Course #${value}`;
      }
    },
    { 
      header: "Phone", 
      accessor: "Phone",
      cell: (value: string) => <div className="text-gray-700">{value}</div>
    },
    {
  header: "Status",
  accessor: "Status",
  cell: (value: string | null) => {
    const status = value ?? "unknown";

    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
          status === "approved"
            ? "bg-green-100 text-green-800"
            : status === "pending"
            ? "bg-yellow-100 text-yellow-800"
            : status === "rejected"
            ? "bg-red-100 text-red-800"
            : "bg-gray-100 text-gray-800"
        }`}
      >
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  },
},
    { 
      header: "Date", 
      accessor: "CreatedAt",
      cell: (value: string) => {
        const date = new Date(value);
        return date.toLocaleDateString('en-IN');
      }
    },
  ];

  // Table columns for pending fees
  const feesColumns = [
    { 
      header: "Student", 
      accessor: "StudentName",
      cell: (value: string) => <div className="font-medium">{value}</div>
    },
    { 
      header: "Course", 
      accessor: "CourseName",
      cell: (value: string) => <div className="text-gray-700">{value || "N/A"}</div>
    },
    { 
      header: "Amount", 
      accessor: "TotalFee",
      cell: (value: number) => (
        <div className="font-medium text-red-600">
          ₹{(value || 0).toLocaleString('en-IN')}
        </div>
      )
    },
    { 
      header: "Monthly Fee", 
      accessor: "FeesPerMonth",
      cell: (value: number) => (
        <div className="text-gray-700">
          ₹{(value || 0).toLocaleString('en-IN')}
        </div>
      )
    },
    { 
      header: "Created", 
      accessor: "CreatedOn",
      cell: (value: string) => {
        const date = new Date(value);
        return date.toLocaleDateString('en-IN');
      }
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-ink">Analytics dashboard</h1>
            {xmas && (
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-[#C8102E]">
                Festive View
              </span>
            )}
          </div>
          <p className="text-stone-500">A live snapshot of students, fees and enrollments</p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={handleDownloadReport}
            className={`inline-flex items-center px-4 py-2 border rounded-lg text-sm font-medium bg-white transition ${
              xmas
                ? "border-rose-200 text-[#8F1025] hover:bg-rose-50"
                : "border-gray-300 text-gray-700 hover:bg-gray-50"
            }`}
          >
            <Download className="w-4 h-4 mr-2" />
            Export Report
          </button>
          <button
            onClick={fetchDashboardData}
            className={`inline-flex items-center px-4 py-2 border border-transparent rounded-lg text-sm font-medium text-white transition ${
              xmas
                ? "bg-[#C8102E] shadow-sm hover:bg-[#8F1025]"
                : "bg-gray-900 hover:bg-gray-800"
            }`}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh Data
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Total Students"
          value={stats.totalStudents}
          icon={Users}
          trend={{
            value: stats.totalStudents > 0 ? Math.round((stats.activeStudents / stats.totalStudents) * 100) : 0,
            isPositive: stats.activeStudents > stats.totalStudents / 2
          }}
          subtitle={`${stats.activeStudents} active, ${stats.inactiveStudents} inactive`}
          color="blue"
          loading={loading.stats}
        />
        <StatsCard
          title="Total Courses"
          value={stats.totalCourses}
          icon={BookOpen}
          trend={{
            value: stats.totalCourses > 0 ? Math.round((stats.activeCourses / stats.totalCourses) * 100) : 0,
            isPositive: stats.activeCourses > stats.totalCourses / 2
          }}
          subtitle={`${stats.activeCourses} active, ${stats.webCourses} on website`}
          color="green"
          loading={loading.stats}
        />
        <StatsCard
          title="Total Revenue"
          value={`₹${stats.lifetimeEarnings.toLocaleString('en-IN')}`}
          icon={CreditCard}
          trend={{
            value: stats.currentMonthEarnings > 0 ? Math.round((stats.currentMonthEarnings / (stats.currentMonthEarnings + stats.currentMonthPending)) * 100) : 0,
            isPositive: stats.currentMonthEarnings > 0
          }}
          subtitle={`₹${stats.currentMonthPending.toLocaleString('en-IN')} pending this month`}
          color="purple"
          loading={loading.stats}
        />
        <StatsCard
          title="Total Teachers"
          value={stats.totalTeachers}
          icon={UserCog}
          trend={{
            value: stats.totalTeachers > 0 ? Math.round((stats.activeTeachers / stats.totalTeachers) * 100) : 0,
            isPositive: stats.activeTeachers > stats.totalTeachers / 2
          }}
          subtitle={`${stats.activeTeachers} active, ${stats.teachersWithoutCourse} unassigned`}
          color="orange"
          loading={loading.stats}
        />
      </div>

      {/* Secondary Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Pending Enrollments"
          value={stats.pendingEnrollments}
          icon={Clock}
          trend={{
            value: stats.totalEnrollments > 0 ? Math.round((stats.pendingEnrollments / stats.totalEnrollments) * 100) : 0,
            isPositive: false
          }}
          subtitle={`${stats.approvedEnrollments} approved, ${stats.rejectedEnrollments} rejected`}
          color="yellow"
          loading={loading.enrollments}
          small={true}
        />
        <StatsCard
          title="Students without Course"
          value={stats.studentsWithoutCourse}
          icon={UserX}
          trend={{
            value: stats.totalStudents > 0 ? Math.round((stats.studentsWithoutCourse / stats.totalStudents) * 100) : 0,
            isPositive: false
          }}
          subtitle={`${stats.totalStudents > 0 ? Math.round((stats.studentsWithoutCourse / stats.totalStudents) * 100) : 0}% of total`}
          color="red"
          loading={loading.stats}
          small={true}
        />
        <StatsCard
          title="Pending Fees"
          value={stats.studentsWithPendingFees}
          icon={AlertCircle}
          trend={{
            value: stats.totalStudents > 0 ? Math.round((stats.studentsWithPendingFees / stats.totalStudents) * 100) : 0,
            isPositive: false
          }}
          subtitle={`₹${stats.currentMonthPending.toLocaleString('en-IN')} total pending`}
          color="red"
          loading={loading.fees}
          small={true}
        />
        <StatsCard
          title="Teachers Unassigned"
          value={stats.teachersWithoutCourse}
          icon={BookX}
          trend={{
            value: stats.totalTeachers > 0 ? Math.round((stats.teachersWithoutCourse / stats.totalTeachers) * 100) : 0,
            isPositive: false
          }}
          subtitle={`${stats.totalTeachers > 0 ? Math.round((stats.teachersWithoutCourse / stats.totalTeachers) * 100) : 0}% of faculty`}
          color="orange"
          loading={loading.stats}
          small={true}
        />
        <StatsCard
          title="Certificates Issued"
          value={stats.totalCertificates}
          icon={Award}
          trend={{
            value: stats.totalCertificates > 0 ? Math.round((stats.certificatesThisMonth / stats.totalCertificates) * 100) : 0,
            isPositive: stats.certificatesThisMonth > 0
          }}
          subtitle={`${stats.certificatesToday} today, ${stats.certificatesThisMonth} this month${stats.revokedCertificates ? `, ${stats.revokedCertificates} revoked` : ""}`}
          color="green"
          loading={loading.stats}
          small={true}
        />
      </div>

      {/* Charts & Tables Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Enrollments */}
        <div
          className={`bg-white rounded-xl border p-6 ${
            xmas ? "border-rose-100/90" : ""
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Recent Enrollments</h2>
              <p className="text-sm text-gray-600">Latest course enrollment requests</p>
            </div>
            <button 
              onClick={() => router.push('/admin/enrollments')}
              className={`text-sm font-medium transition ${
                xmas
                  ? "text-[#C8102E] hover:text-[#8F1025]"
                  : "text-gray-900 hover:text-gray-700"
              }`}
            >
              View All →
            </button>
          </div>
          <DataTable
  columns={enrollmentColumns}
  data={recentEnrollments.slice(
    (enrollmentPage - 1) * PAGE_SIZE,
    enrollmentPage * PAGE_SIZE
  )}
  pagination
  pageSize={PAGE_SIZE}
  totalItems={recentEnrollments.length}
  currentPage={enrollmentPage}
  onPageChange={setEnrollmentPage}
  loading={loading.enrollments}
/>

        </div>

        {/* Pending Fees */}
        <div
          className={`bg-white rounded-xl border p-6 ${
            xmas ? "border-rose-100/90" : ""
          }`}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Pending Fees</h2>
              <p className="text-sm text-gray-600">Students with outstanding payments</p>
            </div>
            <button 
              onClick={() => router.push('/admin/fees')}
              className={`text-sm font-medium transition ${
                xmas
                  ? "text-[#C8102E] hover:text-[#8F1025]"
                  : "text-gray-900 hover:text-gray-700"
              }`}
            >
              View All →
            </button>
          </div>
<DataTable
  columns={feesColumns}
  data={pendingFees.slice(
    (feesPage - 1) * pgsize,
    feesPage * pgsize
  )}
  pagination
  pageSize={pgsize}
  totalItems={pendingFees.length}
  currentPage={feesPage}
  onPageChange={setFeesPage}
  loading={loading.fees}
/>

        </div>
      </div>

      {/* Student Management Section */}
      <div
        className={`bg-white rounded-xl border p-6 ${
          xmas ? "border-rose-100/90" : ""
        }`}
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Student Management</h2>
            <p className="text-sm text-gray-600">
              {filteredStudents.length} students found • {stats.activeStudents} active • {stats.inactiveStudents} inactive
            </p>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={handleAddStudent}
              className={`inline-flex items-center px-4 py-2 border border-transparent rounded-lg text-sm font-medium text-white transition ${
                xmas
                  ? "bg-[#C8102E] shadow-sm hover:bg-[#8F1025]"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              <Users className="w-4 h-4 mr-2" />
              Add Student
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          {/* Status Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Status
            </label>
            <select
              value={filters.status}
              onChange={(e) => handleFilterChange("status", e.target.value as FilterState["status"])}
              className={`w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:border-transparent ${
                xmas ? "focus:ring-[#C8102E]" : "focus:ring-blue-500"
              }`}
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* Pending Fees Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Pending Fees
            </label>
            <select
              value={filters.pendingFees === null ? "all" : filters.pendingFees ? "true" : "false"}
              onChange={(e) => {
                const value = e.target.value;
                handleFilterChange("pendingFees", 
                  value === "all" ? null : value === "true"
                );
              }}
              className={`w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:border-transparent ${
                xmas ? "focus:ring-[#C8102E]" : "focus:ring-blue-500"
              }`}
            >
              <option value="all">All Fees Status</option>
              <option value="true">With Pending Fees</option>
              <option value="false">No Pending Fees</option>
            </select>
          </div>

          {/* Search */}
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Search Students
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-gray-400" />
              </div>
              <input
                type="text"
                value={filters.search}
                onChange={(e) => handleFilterChange("search", e.target.value)}
                placeholder="Search by name, registration, phone, course..."
                className={`block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:border-transparent ${
                  xmas ? "focus:ring-[#C8102E]" : "focus:ring-blue-500"
                }`}
              />
            </div>
          </div>
        </div>

{/* Students Table */}
<DataTable
  columns={studentColumns}
  data={filteredStudents.slice(
    (filters.page - 1) * filters.pageSize,
    filters.page * filters.pageSize
  )}
  searchable={false}
  pagination={true}
  pageSize={filters.pageSize}
  totalItems={filteredStudents.length}
  currentPage={filters.page}
  onPageChange={(page) => handleFilterChange("page", page)}
  loading={loading.students}
/>

        {/* Summary Stats */}
        <div className="mt-6 pt-6 border-t border-gray-200">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div
              className={`p-4 rounded-lg ${
                xmas ? "bg-rose-50 ring-1 ring-rose-100" : "bg-blue-50"
              }`}
            >
              <div
                className={`text-sm font-medium ${
                  xmas ? "text-[#C8102E]" : "text-blue-700"
                }`}
              >
                Total Students
              </div>
              <div
                className={`text-2xl font-bold ${
                  xmas ? "text-[#8F1025]" : "text-blue-900"
                }`}
              >
                {stats.totalStudents}
              </div>
            </div>
            <div className="bg-green-50 p-4 rounded-lg">
              <div className="text-sm font-medium text-green-700">Active Students</div>
              <div className="text-2xl font-bold text-green-900">{stats.activeStudents}</div>
            </div>
            <div className="bg-red-50 p-4 rounded-lg">
              <div className="text-sm font-medium text-red-700">Inactive Students</div>
              <div className="text-2xl font-bold text-red-900">{stats.inactiveStudents}</div>
            </div>
            <div className="bg-yellow-50 p-4 rounded-lg">
              <div className="text-sm font-medium text-yellow-700">Without Course</div>
              <div className="text-2xl font-bold text-yellow-900">{stats.studentsWithoutCourse}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}