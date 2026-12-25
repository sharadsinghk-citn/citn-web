"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  User,
  BookOpen,
  Calendar,
  Award,
  DollarSign,
  GraduationCap,
  Clock,
  BarChart3,
  TrendingUp,
  FileText,
  Sparkles,
  Zap,
  CheckCircle,
  XCircle,
  AlertCircle,
  Edit,
  Shield,
  ExternalLink,
  Download,
  ChevronRight,
  Mail,
  Phone,
  MapPin,
  Loader2,
  Bell,
  Settings,
  Home,
  CreditCard,
  Percent,
  Users,
  Bookmark,
  Filter,
  Search,
  MoreVertical,
  Eye,
  Clock4,
  Target,
  PieChart,
  CalendarDays
} from "lucide-react";
import { isDecorationsActive } from "@/components/christmas/christmas-config";

interface StudentProfile {
  StudentId: number;
  StudentFirstName: string;
  StudentLastName?: string;
  RegistrationNumber?: string;
  EmailId?: string;
  ContactNo?: string;
  CourseName?: string;
  AdmissionYear?: string;
  Status?: string | number;
  ProfileImage?: string | null;
  Gender?: string;
  Dob?: string;
  Address?: string;
  City?: string;
  State?: string;
  Country?: string;
  Pincode?: string;
  FathersName?: string;
  MothersName?: string;
  HighestQualification?: string;
  Active?: number;
}

interface FeeRecord {
  ReceiptID: string;
  FeeType: string;
  Amount: number;
  PaymentDate: string;
  Status: "Paid" | "Pending" | "Due";
  CourseName?: string;
  ModeofPayment?: string;
}

interface MarkRecord {
  MarksId: number;

  CourseName: string;
  ExamName: string;

  TheoryObtainMarks: number;
  PracticaObtainMarks: number;
  AssignmentObtainMarks: number;
  VivaObtainMarks: number;

  TheoryMaxMarks: number;
  PracticalMaxMarks: number;
  AssignmentMaxMarks: number;
  VivaMaxMarks: number;

  MaximumMarks: number;

  Percentage: number;
  Grade: string;
  ExamDate: string;
}


interface Course {
  CourseId: number;
  CourseName: string;
  CourseDuration: number;
  CourseFees: number;
  AssignedOn: string;
  Status: string;
}

interface CertificateRecord {
  CertificateId: number;
  CertificateNumber: string;
  StudentId: number;
  CourseId: number;
  StudentName: string;
  RegistrationNumber?: string;
  CourseName?: string;
  CertificateType: string;
  Grade?: string;
  IssueDate?: string;
  CompletionDate?: string;
  Status: string;
  CreatedOn: string;
  HasPdf: boolean;
  HasDocx: boolean;
}



interface DashboardStats {
  totalCourses: number;
  averageMarks: number;
  pendingFees: number;
  totalPaid: number;
  totalFee: number;
}

export default function StudentDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [activeTab, setActiveTab] = useState<"overview" | "courses" | "fees" | "marks" | "certificates" | "profile">(
    (searchParams.get('tab') as any) || "overview"
  );
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [stats, setStats] = useState<DashboardStats>({
    totalCourses: 0,
    averageMarks: 0,
    pendingFees: 0,
    totalPaid: 0,
    totalFee: 0,
  });
  const [feeHistory, setFeeHistory] = useState<FeeRecord[]>([]);
  const [markHistory, setMarkHistory] = useState<MarkRecord[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Update URL when tab changes
useEffect(() => {
  const currentTab = searchParams.get("tab") || "overview";

  // ⛔ Stop if URL already matches state
  if (currentTab === activeTab) return;

  const params = new URLSearchParams(searchParams.toString());

  if (activeTab === "overview") {
    params.delete("tab");
  } else {
    params.set("tab", activeTab);
  }

  router.replace(`?${params.toString()}`, { scroll: false });
}, [activeTab]); // ❗ REMOVE searchParams & router from deps

  // Main fetch on mount
  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Profile and the four data fetches run in parallel: the data
      // endpoints identify the student from the JWT, not from the
      // profile response, so nothing needs to wait for the profile.
      // Only the photo fetch truly depends on profile data.
      // (Previously the profile blocked the batch — a measured
      // waterfall; see docs/PERFORMANCE.md Phase 4.)
      const profilePromise = (async () => {
        const profileRes = await fetch("/api/student/my/profile", {
          credentials: "include",
          headers: { "Cache-Control": "no-cache" },
        });

        if (!profileRes.ok) {
          throw new Error("Failed to load profile");
        }

        const profileData: StudentProfile = await profileRes.json();
        setProfile(profileData);

        // Fetch profile photo (needs the profile's StudentId)
        fetchProfilePhoto(profileData);
        return profileData;
      })();

      // Each dataset is fetched exactly once; stats are derived from
      // the same results (previously courses & marks were fetched
      // twice, plus a dead request to /api/fees/installments/1).
      const batchPromise = Promise.allSettled([
        fetchStudentCourses(),
        fetchFeeHistory(),
        fetchMarkHistory(),
        fetchCertificates(),
      ]);

      await batchPromise;
      await profilePromise; // throws if the profile failed

    } catch (err: any) {
      const errorMessage = err.response?.data?.message || err.message || "Failed to load dashboard data";
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const fetchProfilePhoto = async (profileData: StudentProfile) => {
    if (!profileData?.StudentId) return;

    const possibleUrls = [
      `/api/student/${profileData.StudentId}/photo`,
      `/api/admin/students/${profileData.StudentId}/photo`,
    ];

    for (const url of possibleUrls) {
      try {
        const res = await fetch(url, { credentials: "include" });
        if (res.ok) {
          const blob = await res.blob();
          if (blob.type.startsWith("image/")) {
            const objectUrl = URL.createObjectURL(blob);
            setAvatarUrl(objectUrl);
            return;
          }
        }
      } catch (err) {
        console.debug("Photo fetch attempt failed", err);
      }
    }

    // Fallback to ProfileImage field
    if (profileData.ProfileImage) {
      if (/^https?:\/\//.test(profileData.ProfileImage)) {
        setAvatarUrl(profileData.ProfileImage);
      } else {
        const candidate = profileData.ProfileImage.startsWith("/")
          ? profileData.ProfileImage
          : `/uploads/${profileData.ProfileImage}`;
        setAvatarUrl(candidate);
      }
    } else {
      setAvatarUrl(null);
    }
  };


  // 📊 Stats derived from already-fetched data — no extra API calls
  useEffect(() => {
    setStats(prev => ({ ...prev, totalCourses: courses.length }));
  }, [courses]);

  useEffect(() => {
    let averageMarks = 0;
    if (markHistory.length > 0) {
      const total = markHistory.reduce(
        (sum: number, mark: any) =>
          sum + (mark.Percentage || (mark as any).ObtainedMarks || 0),
        0
      );
      averageMarks = Math.round(total / markHistory.length);
    }
    setStats(prev => ({ ...prev, averageMarks }));
  }, [markHistory]);

  const calculateFeeStats = (courses: Course[], feeHistory: FeeRecord[]) => {
  const totalCourseFees = courses.reduce(
    (sum, c) => sum + (Number(c.CourseFees) || 0),
    0
  );

  const totalPaid = feeHistory
    .filter(f => f.Status === "Paid")
    .reduce((sum, f) => sum + (Number(f.Amount) || 0), 0);

  const pendingFees = Math.max(totalCourseFees - totalPaid, 0);

  return {
    totalFee: totalCourseFees,
    totalPaid,
    pendingFees,
  };
};

useEffect(() => {
  if (courses.length === 0) return;

  const feeStats = calculateFeeStats(courses, feeHistory);

  setStats(prev => ({
    ...prev,
    totalFee: feeStats.totalFee,
    totalPaid: feeStats.totalPaid,
    pendingFees: feeStats.pendingFees,
  }));
}, [courses, feeHistory]);


  const fetchStudentCourses = async () => {
    try {
      const res = await fetch(`/api/student/my/courses`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setCourses(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error fetching courses:", err);
    }
  };

const fetchFeeHistory = async () => {
  try {
    const res = await fetch(`/api/students/fees/installments/me`, {
      credentials: "include",
    });

    if (!res.ok) return;

    const data = await res.json();
    const list = data.installments || [];

    const normalized: FeeRecord[] = list.map((f: any) => ({
      ReceiptID: `RCPT-${f.StudentCourseFeesId}`,
      FeeType: "Course Fee",
      Amount: Number(f.CourseFees) || 0,
      PaymentDate: f.ReceivedDate || null,
      Status: "Paid", // IMPORTANT: installments = paid
      CourseName: f.CourseName,
      ModeofPayment: f.ModeofPayment,
    }));

    setFeeHistory(normalized);
  } catch (err) {
    console.error("Error fetching fee history:", err);
  }
};


  const fetchMarkHistory = async () => {
    try {
      const res = await fetch(`/api/student/my/marks`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setMarkHistory(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error fetching marks:", err);
    }
  };

  // 🎓 Fetch already-generated certificates (retrieved from the
  // database — never regenerated on view)
  const fetchCertificates = async () => {
    try {
      const res = await fetch(`/api/student/certificates/my`, { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setCertificates(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error fetching certificates:", err);
    }
  };



  const handleTabChange = (tab: "overview" | "courses" | "fees" | "marks" | "certificates" | "profile") => {
    setActiveTab(tab);
  };

  const formatDate = (dateString?: string | null) => {
    if (!dateString) return "—";
    try {
      return new Date(dateString).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 }).format(amount);

  const xmas = isDecorationsActive();

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error && !profile) {
    return (
      <motion.div
        className={`min-h-screen text-gray-900 ${
          xmas
            ? "bg-gradient-to-br from-rose-50 via-[#F8FAFC] to-red-50/70"
            : "bg-gradient-to-br from-amber-50 to-orange-50"
        }`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8 }}
      >
        <div className="flex items-center justify-center p-4 min-h-screen">
          <Card className="w-full max-w-md border-0 shadow-2xl bg-white/80 backdrop-blur-sm">
            <CardContent className="pt-8 pb-6">
              <div className="text-center">
                <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 bg-gradient-to-br from-red-100 to-red-200">
                  <AlertCircle className="h-10 w-10 text-red-500" />
                </div>
                <h2 className="text-2xl font-bold mb-3 text-gray-900">
                  Error Loading Dashboard
                </h2>
                <p className="mb-6 leading-relaxed text-gray-600">
                  {error}
                </p>
                <div className="space-y-3">
                  <Button
                    onClick={fetchDashboardData}
                    className={`w-full text-white shadow-lg hover:shadow-xl transition-all duration-200 ${
                      xmas
                        ? "bg-gradient-to-r from-[#C8102E] to-[#8F1025] hover:from-[#A30B24] hover:to-[#740B1D]"
                        : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
                    }`}
                  >
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Try Again
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className={`min-h-screen text-ink ${xmas ? "bg-[#F8FAFC]" : "bg-cream"}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.8 }}
    >
  

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Header */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="mb-8"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">
                Welcome back,{" "}
                <span className={xmas ? "text-[#C8102E]" : "text-amber-600"}>
                  {profile?.StudentFirstName}!
                </span>
              </h1>
              <p className="text-gray-600 mt-2">
                Here&apos;s your academic overview and progress summary
              </p>
            </div>
            <div className="flex items-center space-x-3">
             
              <Button 
                className={
                  xmas
                    ? "bg-gradient-to-r from-[#C8102E] to-[#8F1025] hover:from-[#A30B24] hover:to-[#740B1D] text-white shadow-sm"
                    : "bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
                }
                onClick={fetchDashboardData}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh
              </Button>
            </div>
          </div>
        </motion.div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Left Sidebar */}
          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className={`lg:col-span-1 ${isSidebarCollapsed ? 'lg:col-span-1' : ''}`}
          >
            <Card
              className={`relative overflow-hidden shadow-lg rounded-2xl bg-white/90 backdrop-blur-sm sticky top-24 ${
                xmas ? "border border-rose-100/90" : "border-0"
              }`}
            >
              {xmas && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />
              )}
              <CardContent className="p-6">
                {/* Profile Summary */}
                <div className="flex flex-col items-center mb-8">
                  <div className="relative mb-4">
                    <div className="h-24 w-24 rounded-2xl overflow-hidden border-4 border-white shadow-xl">
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt="Student Avatar"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div
                          className={`h-full w-full flex items-center justify-center text-2xl font-bold text-white ${
                            xmas
                              ? "bg-gradient-to-br from-[#C8102E] to-[#8F1025]"
                              : "bg-gradient-to-br from-amber-500 to-orange-500"
                          }`}
                        >
                          {profile?.StudentFirstName?.charAt(0) || "S"}
                          {profile?.StudentLastName?.charAt(0) || ""}
                        </div>
                      )}
                    </div>
                    <div className="absolute -bottom-2 -right-2 bg-green-500 text-white text-xs font-semibold px-2 py-1 rounded-full">
                      Active
                    </div>
                  </div>
                  <h3 className="font-bold text-lg text-gray-900">
                    {profile?.StudentFirstName} {profile?.StudentLastName}
                  </h3>
                  <p className="text-sm text-gray-600">{profile?.CourseName}</p>
                  <Badge
                    className={
                      xmas
                        ? "mt-2 bg-rose-50 text-[#C8102E] border border-rose-200 hover:bg-rose-50"
                        : "mt-2 bg-amber-100 text-amber-800 hover:bg-amber-100"
                    }
                  >
                    ID: {profile?.RegistrationNumber || "—"}
                  </Badge>
                </div>

                {/* Navigation */}
                <nav className="space-y-2">
                  {[
                    { id: "overview", label: "Overview", icon: Home, count: null },
                    { id: "courses", label: "My Courses", icon: BookOpen, count: courses.length },
                    { id: "fees", label: "Fees", icon: CreditCard, count: feeHistory.filter(f => f.Status === "Paid").length },
                    { id: "marks", label: "Marks", icon: Award, count: markHistory.length },
                    { id: "certificates", label: "My Certificates", icon: GraduationCap, count: certificates.filter((c: any) => ["diploma_with_image", "certificate_with_image"].includes(c.CertificateType)).length },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <motion.button
                        key={item.id}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleTabChange(item.id as any)}
                        className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all duration-300 group ${activeTab === item.id
                            ? xmas
                              ? "bg-gradient-to-r from-[#C8102E] to-[#8F1025] text-white shadow-[0_8px_20px_-6px_rgba(200,16,46,0.45)]"
                              : "bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-lg"
                            : xmas
                              ? "text-gray-700 hover:bg-rose-50 hover:text-[#C8102E] hover:shadow-sm"
                              : "text-gray-700 hover:bg-amber-50 hover:text-amber-600 hover:shadow-md"
                          }`}
                      >
                        <div className="flex items-center space-x-3">
                          <Icon className="h-4 w-4" />
                          <span>{item.label}</span>
                        </div>
                        {item.count !== null && (
                          <Badge className={`px-2 py-0.5 text-xs ${activeTab === item.id
                              ? 'bg-white/20 text-white'
                              : xmas
                                ? 'bg-rose-50 text-[#C8102E] border border-rose-100'
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                            {item.count}
                          </Badge>
                        )}
                      </motion.button>
                    );
                  })}
                </nav>

                {/* Quick Stats */}
                <div className="mt-8 pt-6 border-t border-gray-100">
                  <h4 className="text-sm font-semibold text-gray-700 mb-4">Quick Stats</h4>
                  <div className="space-y-3">
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Avg Marks</span>
                      <span className="font-semibold">{stats.averageMarks}%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Pending Fees</span>
                      <span className="font-semibold text-red-600">{formatCurrency(stats.pendingFees)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Main Content */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="lg:col-span-3"
          >
            <AnimatePresence mode="wait">
              {activeTab === "overview" && (
                <OverviewTab
                  key="overview"
                  profile={profile}
                  stats={stats}
                  courses={courses}
                  feeHistory={feeHistory}
                  markHistory={markHistory}
                  formatDate={formatDate}
                  formatCurrency={formatCurrency}
                />
              )}

              {activeTab === "courses" && (
                <CoursesTab
                  key="courses"
                  courses={courses}
                  formatDate={formatDate}
                />
              )}

              {activeTab === "fees" && (
                <FeesTab
                  key="fees"
                  feeHistory={feeHistory}
                  stats={stats}
                  formatDate={formatDate}
                  formatCurrency={formatCurrency}
                />
              )}

              {activeTab === "marks" && (
                <MarksTab
                  key="marks"
                  markHistory={markHistory}
                  formatDate={formatDate}
                />
              )}

              {activeTab === "certificates" && (
                <CertificatesTab
                  key="certificates"
                  certificates={certificates}
                  formatDate={formatDate}
                />
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
function OverviewTab({
  profile,
  stats,
  courses,
  feeHistory,
  markHistory,
  formatDate,
  formatCurrency,
}: any) {
  const router = useRouter();
  const xmas = isDecorationsActive();

  const paymentProgress =
    stats.totalFee > 0
      ? Math.round((stats.totalPaid / stats.totalFee) * 100)
      : 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Enrolled Courses"
          value={stats.totalCourses.toString()}
          change="+2 this semester"
          icon={BookOpen}
          color="amber"
          progress={100}
        />

     

        <StatCard
          title="Average Marks"
          value={`${stats.averageMarks}%`}
          change="Top 20% in class"
          icon={Award}
          color="green"
          progress={stats.averageMarks}
        />

        <StatCard
          title="Pending Fees"
          value={formatCurrency(stats.pendingFees)}
          change={`${paymentProgress}% paid`}
          icon={DollarSign}
          color="red"
          progress={paymentProgress}
        />
      </div>


      {/* Recent Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Courses */}
        <Card
          className={`shadow-lg rounded-2xl bg-white/90 backdrop-blur-sm ${
            xmas ? "border border-rose-100/90" : "border-0"
          }`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <BookOpen
                  className={`h-5 w-5 ${
                    xmas ? "text-[#C8102E]" : "text-amber-600"
                  }`}
                />
                <span className="text-lg">Recent Courses</span>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {courses.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No courses enrolled"
                description="You are not enrolled in any courses yet"
              />
            ) : (
              courses.slice(0, 3).map((course: any, index: number) => (
                <CourseCard
                  key={course.CourseId}
                  course={course}
                  formatDate={formatDate}
                  delay={index * 100}
                />
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Payments */}
        <Card
          className={`shadow-lg rounded-2xl bg-white/90 backdrop-blur-sm ${
            xmas ? "border border-rose-100/90" : "border-0"
          }`}
        >
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <CreditCard className="h-5 w-5 text-green-600" />
                <span className="text-lg">Recent Payments</span>
              </div>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {feeHistory.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="No payment records"
                description="No fee payment records found"
              />
            ) : (
              feeHistory.slice(0, 3).map((fee: any, index: number) => (
                <FeeCard
                  key={fee.ReceiptID}
                  fee={fee}
                  formatDate={formatDate}
                  formatCurrency={formatCurrency}
                  delay={index * 100}
                />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Exams */}
      {markHistory.length > 0 && (
        <Card
          className={`shadow-lg rounded-2xl bg-white/90 backdrop-blur-sm ${
            xmas ? "border border-rose-100/90" : "border-0"
          }`}
        >
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Calendar
                className={`h-5 w-5 ${
                  xmas ? "text-[#C8102E]" : "text-purple-600"
                }`}
              />
              <span>Upcoming Exams</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {markHistory.slice(0, 2).map((exam: any) => (
                <div
                  key={exam.MarksId}
                  className={`flex items-center justify-between p-4 rounded-xl ${
                    xmas
                      ? "bg-gradient-to-r from-rose-50 to-red-50/70 border border-rose-100"
                      : "bg-gradient-to-r from-purple-50 to-pink-50"
                  }`}
                >
                  <div>
                    <h4 className="font-semibold text-gray-900">{exam.ExamName}</h4>
                    <p className="text-sm text-gray-600">{exam.CourseName}</p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-600">Expected</div>
                    <div
                      className={`text-lg font-bold ${
                        xmas ? "text-[#C8102E]" : "text-purple-600"
                      }`}
                    >
                      {exam.Percentage}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </motion.div>
  );
}

// Enhanced Stat Card Component
interface StatCardProps {
  title: string;
  value: string;
  change: string;
  icon: React.FC<React.SVGProps<SVGSVGElement>>;
  color: "amber" | "green" | "purple" | "orange" | "blue" | "red";
  progress: number;
}

function StatCard({ title, value, change, icon: Icon, color, progress }: StatCardProps) {
  const xmas = isDecorationsActive();
  const colorClasses = xmas
    ? {
        amber: 'from-[#C8102E] to-[#8F1025]',
        green: 'from-emerald-600 to-emerald-500',
        purple: 'from-[#8F1025] to-[#C8102E]',
        orange: 'from-[#C8102E] to-amber-500',
        blue: 'from-[#C8102E] to-[#8F1025]',
        red: 'from-[#C8102E] to-rose-600',
      }
    : {
        amber: 'from-amber-500 to-orange-500',
        green: 'from-green-500 to-emerald-500',
        purple: 'from-purple-500 to-pink-500',
        orange: 'from-orange-500 to-red-500',
        blue: 'from-blue-500 to-cyan-500',
        red: 'from-red-500 to-pink-500',
      };

  return (
    <Card
      className={`relative shadow-lg rounded-2xl hover:shadow-xl transition-all duration-300 bg-white/90 backdrop-blur-sm overflow-hidden ${
        xmas ? "border border-rose-100/90" : "border-0"
      }`}
    >
      {xmas && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />
      )}
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className={`p-3 rounded-xl bg-gradient-to-br ${colorClasses[color]} shadow-md`}>
            <Icon className="h-6 w-6 text-white" />
          </div>
          <Badge
            className={
              xmas
                ? "bg-rose-50 text-[#C8102E] border border-rose-100 hover:bg-rose-50"
                : "bg-gray-100 text-gray-700 hover:bg-gray-100"
            }
          >
            +{progress}%
          </Badge>
        </div>
        
        <h3 className="text-2xl font-bold text-gray-900 mb-1">{value}</h3>
        <p className="text-sm font-medium text-gray-700 mb-2">{title}</p>
        <p className="text-xs text-gray-500">{change}</p>
        
        <div className="mt-4">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>Progress</span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
              className={`h-full rounded-full bg-gradient-to-r ${colorClasses[color]}`}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Enhanced Course Card Component
function CourseCard({ course, formatDate, delay = 0 }: any) {
  const xmas = isDecorationsActive();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: delay / 1000 }}
      className={`flex items-center p-4 rounded-xl border border-gray-200 hover:shadow-md transition-all duration-300 bg-white group cursor-pointer ${
        xmas ? "hover:border-rose-200" : "hover:border-amber-200"
      }`}
    >
      <div
        className={`p-3 rounded-lg transition-all duration-300 ${
          xmas
            ? "bg-gradient-to-br from-rose-50 to-red-50 group-hover:from-rose-100 group-hover:to-red-100"
            : "bg-gradient-to-br from-amber-50 to-orange-50 group-hover:from-amber-100 group-hover:to-orange-100"
        }`}
      >
        <BookOpen
          className={`h-5 w-5 ${xmas ? "text-[#C8102E]" : "text-amber-600"}`}
        />
      </div>
      <div className="flex-1 ml-4">
        <h4
          className={`font-semibold text-gray-900 transition-colors ${
            xmas ? "group-hover:text-[#C8102E]" : "group-hover:text-amber-700"
          }`}
        >
          {course.CourseName}
        </h4>
        <div className="flex items-center text-sm text-gray-600 mt-1">
          <Clock className="h-3 w-3 mr-1" />
          <span>{course.CourseDuration} months</span>
          <span className="mx-2">•</span>
          <DollarSign className="h-3 w-3 mr-1" />
          <span>₹{course.CourseFees?.toLocaleString() || "0"}</span>
        </div>
      </div>
      <Badge className={`ml-2 ${course.Status === "Active" ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
        {course.Status}
      </Badge>
      <ChevronRight
        className={`h-5 w-5 text-gray-400 ml-3 transition-colors ${
          xmas ? "group-hover:text-[#C8102E]" : "group-hover:text-amber-600"
        }`}
      />
    </motion.div>
  );
}

// Enhanced Fee Card Component
function FeeCard({ fee, formatDate, formatCurrency, delay = 0 }: any) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: delay / 1000 }}
      className="flex items-center justify-between p-4 rounded-xl border border-gray-200 hover:shadow-md transition-all duration-300 bg-white"
    >
      <div className="flex items-center">
        <div className={`p-3 rounded-lg ${fee.Status === "Paid" ? 'bg-green-50' : 'bg-red-50'}`}>
          {fee.Status === "Paid" ? (
            <CheckCircle className="h-5 w-5 text-green-600" />
          ) : (
            <AlertCircle className="h-5 w-5 text-red-600" />
          )}
        </div>
        <div className="ml-4">
          <h4 className="font-semibold text-gray-900">{fee.FeeType}</h4>
          <p className="text-sm text-gray-600">{formatDate(fee.PaymentDate)}</p>
        </div>
      </div>
      <div className="text-right">
        <p className="font-bold text-gray-900">{formatCurrency(fee.Amount)}</p>
        <Badge className={`mt-1 ${fee.Status === "Paid" ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
          {fee.Status}
        </Badge>
      </div>
    </motion.div>
  );
}

// Empty State Component
function EmptyState({ icon: Icon, title, description }: any) {
  const xmas = isDecorationsActive();

  return (
    <div className="text-center py-8">
      <div
        className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
          xmas
            ? "bg-gradient-to-br from-rose-50 to-red-50 ring-1 ring-rose-100"
            : "bg-gradient-to-br from-amber-50 to-orange-50"
        }`}
      >
        <Icon
          className={`h-8 w-8 ${xmas ? "text-[#C8102E]" : "text-amber-600"}`}
        />
      </div>
      <p className="font-semibold text-gray-900 mb-1">{title}</p>
      <p className="text-sm text-gray-600">{description}</p>
    </div>
  );
}

// Courses Tab Component
function CoursesTab({ courses, formatDate }: any) {
  const xmas = isDecorationsActive();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">My Courses</h2>
          <p className="text-gray-600 mt-1">All your enrolled courses and academic progress</p>
        </div>
        <div className="flex items-center space-x-3">
      
      
        </div>
      </div>

      {courses.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Courses Enrolled"
          description="You are not enrolled in any courses yet"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {courses.map((course: any) => (
            <Card
              key={course.CourseId}
              className={`relative shadow-lg rounded-2xl hover:shadow-xl transition-all duration-300 bg-white/90 backdrop-blur-sm overflow-hidden ${
                xmas ? "border border-rose-100/90" : "border-0"
              }`}
            >
              {xmas && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />
              )}
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div
                    className={`p-3 rounded-xl ${
                      xmas
                        ? "bg-gradient-to-br from-rose-50 to-red-50 ring-1 ring-rose-100"
                        : "bg-gradient-to-br from-amber-50 to-orange-50"
                    }`}
                  >
                    <BookOpen
                      className={`h-6 w-6 ${
                        xmas ? "text-[#C8102E]" : "text-amber-600"
                      }`}
                    />
                  </div>
                  <Badge className={`${course.Status === "Active" ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
                    {course.Status}
                  </Badge>
                </div>
                
                <h3 className="text-xl font-bold text-gray-900 mb-2">{course.CourseName}</h3>
                
                <div className="space-y-3 mb-6">
                  <div className="flex items-center text-sm text-gray-600">
                    <Calendar
                      className={`h-4 w-4 mr-2 ${
                        xmas ? "text-[#C8102E]" : "text-amber-600"
                      }`}
                    />
                    <span>Duration: {course.CourseDuration} months</span>
                  </div>
                  <div className="flex items-center text-sm text-gray-600">
                    <DollarSign className="h-4 w-4 mr-2 text-green-600" />
                    <span>Fees: ₹{course.CourseFees?.toLocaleString() || "0"}</span>
                  </div>
                
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// Fees Tab Component
function FeesTab({ feeHistory, stats, formatDate, formatCurrency }: any) {
  const xmas = isDecorationsActive();
  const pendingFees = feeHistory.filter((f: any) => f.Status === "Pending");

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Fee Management</h2>
          <p className="text-gray-600 mt-1">Track your fee payments and pending dues</p>
        </div>
        
      </div>

      {/* Fee Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card
          className={`border-0 shadow-lg rounded-2xl ${
            xmas
              ? "bg-gradient-to-br from-rose-50 to-red-50/70 ring-1 ring-rose-100"
              : "bg-gradient-to-br from-blue-50 to-cyan-50"
          }`}
        >
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <DollarSign
                className={`h-8 w-8 ${
                  xmas ? "text-[#C8102E]" : "text-blue-600"
                }`}
              />
              <Badge
                className={
                  xmas
                    ? "bg-rose-100 text-[#8F1025]"
                    : "bg-blue-100 text-blue-800"
                }
              >
                Total
              </Badge>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-1">{formatCurrency(stats.totalFee)}</h3>
            <p className="text-sm text-gray-600">Total Course Fee</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-green-50 to-emerald-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <Badge className="bg-green-100 text-green-800">Paid</Badge>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-1">{formatCurrency(stats.totalPaid)}</h3>
            <p className="text-sm text-gray-600">Total Amount Paid</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-red-50 to-pink-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-4">
              <AlertCircle className="h-8 w-8 text-red-600" />
              <Badge className="bg-red-100 text-red-800">Due</Badge>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-1">{formatCurrency(stats.pendingFees)}</h3>
            <p className="text-sm text-gray-600">Pending Amount</p>
          </CardContent>
        </Card>
      </div>

      {/* Payment Progress */}
      <Card
        className={`shadow-lg rounded-2xl bg-white/90 backdrop-blur-sm ${
          xmas ? "border border-rose-100/90" : "border-0"
        }`}
      >
        <CardHeader>
          <CardTitle>Payment Progress</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between text-sm">
              <span className="text-gray-600">Payment Progress</span>
              <span className="font-semibold">
                {stats.totalFee > 0
                  ? Math.round((stats.totalPaid / stats.totalFee) * 100)
                  : 0}
                %
              </span>
            </div>

            <Progress
              value={
                stats.totalFee > 0
                  ? Math.round((stats.totalPaid / stats.totalFee) * 100)
                  : 0
              }
              className={`h-3 ${xmas ? "bg-rose-100 [&>div]:bg-[#C8102E]" : ""}`}
            />

            <div className="flex justify-between text-sm text-gray-600">
              <span>Paid: {formatCurrency(stats.totalPaid)}</span>
              <span>Total: {formatCurrency(stats.totalFee)}</span>
            </div>
          </div>
        </CardContent>
      </Card>


      {/* Pending Fees */}
      {pendingFees.length > 0 && (
        <Card className="border-0 shadow-lg rounded-2xl bg-gradient-to-br from-red-50 to-pink-50">
          <CardHeader>
            <CardTitle className="flex items-center text-red-800">
              <AlertCircle className="h-5 w-5 mr-2" />
              Pending Payments ({pendingFees.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {pendingFees.map((fee: any) => (
                <div key={fee.ReceiptID} className="flex items-center justify-between p-4 rounded-lg bg-white/50">
                  <div>
                    <p className="font-semibold text-gray-900">{fee.FeeType}</p>
                    <p className="text-sm text-gray-600">{formatDate(fee.PaymentDate)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-red-600">{formatCurrency(fee.Amount)}</p>
                    <Button size="sm" className="mt-2 bg-red-600 hover:bg-red-700 text-white">
                      Pay Now
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Payment History */}
      <Card className="border-0 shadow-lg rounded-2xl bg-white/80 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Payment History</CardTitle>
          <CardDescription>Complete transaction history</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50">
                  <th className="p-3 text-left text-sm font-semibold text-gray-700">Date</th>
                  <th className="p-3 text-left text-sm font-semibold text-gray-700">Receipt ID</th>
                  <th className="p-3 text-left text-sm font-semibold text-gray-700">Type</th>
                  <th className="p-3 text-left text-sm font-semibold text-gray-700">Amount</th>
                  <th className="p-3 text-left text-sm font-semibold text-gray-700">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {feeHistory.map((fee: any) => (
                  <tr key={fee.ReceiptID} className="hover:bg-gray-50">
                    <td className="p-3">{formatDate(fee.PaymentDate)}</td>
                    <td className="p-3 font-medium">{fee.ReceiptID}</td>
                    <td className="p-3">{fee.FeeType || "Course Fee"}</td>
                    <td className="p-3 font-bold">{formatCurrency(fee.Amount)}</td>
                    <td className="p-3">
                      <Badge className={`
                        ${fee.Status === "Paid"
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                        }
                      `}>
                        {fee.Status}
                      </Badge>
                    </td>
                 
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Marks Tab Component
function MarksTab({ markHistory, formatDate }: any) {
  const xmas = isDecorationsActive();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Academic Performance</h2>
          <p className="text-gray-600 mt-1">Your exam results and grades</p>
        </div>
        <div className="flex items-center space-x-3">
       
        </div>
      </div>

      {/* Overall Performance */}
      {markHistory.length > 0 && (
        <Card
          className={`border-0 shadow-lg rounded-2xl ${
            xmas
              ? "bg-gradient-to-br from-rose-50 to-red-50/70 ring-1 ring-rose-100"
              : "bg-gradient-to-br from-purple-50 to-pink-50"
          }`}
        >
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Overall Performance</h3>
                <div
                  className={`text-4xl font-bold mb-1 ${
                    xmas ? "text-[#C8102E]" : "text-purple-600"
                  }`}
                >
                  {Math.round(markHistory.reduce((acc: number, mark: any) => acc + mark.Percentage, 0) / markHistory.length)}%
                </div>
                <p className="text-sm text-gray-600">Average across all exams</p>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-600">Highest Score</div>
                <div className="text-2xl font-bold text-green-600">
                  {Math.max(...markHistory.map((m: any) => m.Percentage))}%
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {markHistory.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No Marks Records"
          description="No exam marks records found"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {markHistory.map((mark: any) => (
            <Card
              key={mark.MarksId}
              className={`relative overflow-hidden shadow-lg rounded-2xl hover:shadow-xl transition-all duration-300 bg-white/90 backdrop-blur-sm ${
                xmas ? "border border-rose-100/90" : "border-0"
              }`}
            >
              {xmas && (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />
              )}
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div
                    className={`p-3 rounded-xl ${
                      xmas
                        ? "bg-gradient-to-br from-rose-50 to-red-50 ring-1 ring-rose-100"
                        : "bg-gradient-to-br from-purple-50 to-pink-50"
                    }`}
                  >
                    <Award
                      className={`h-6 w-6 ${
                        xmas ? "text-[#C8102E]" : "text-purple-600"
                      }`}
                    />
                  </div>
                  <Badge className={`
                    ${mark.Grade === 'A' || mark.Grade === 'A+' ?
                      'bg-green-100 text-green-800' :
                      mark.Grade === 'B' || mark.Grade === 'B+' ?
                        'bg-amber-100 text-amber-800' :
                        'bg-red-100 text-red-800'
                    }`}>
                    Grade: {mark.Grade}
                  </Badge>
                </div>

                <h3 className="text-xl font-bold text-gray-900 mb-2">{mark.ExamName}</h3>
                <p className="text-sm text-gray-600 mb-4">{mark.CourseName} • {formatDate(mark.ExamDate)}</p>
<div className="grid grid-cols-2 gap-4 mb-6">

  <div className="p-3 rounded-lg bg-gray-50 text-center">
    <div className="text-sm text-gray-600">Theory</div>
    <div className="font-bold">
      {mark.TheoryObtainMarks} / {mark.TheoryMaxMarks}
    </div>
  </div>

  <div className="p-3 rounded-lg bg-gray-50 text-center">
    <div className="text-sm text-gray-600">Practical</div>
    <div className="font-bold">
      {mark.PracticaObtainMarks} / {mark.PracticalMaxMarks}
    </div>
  </div>

  <div className="p-3 rounded-lg bg-gray-50 text-center">
    <div className="text-sm text-gray-600">Assignment</div>
    <div className="font-bold">
      {mark.AssignmentObtainMarks} / {mark.AssignmentMaxMarks}
    </div>
  </div>

  <div className="p-3 rounded-lg bg-gray-50 text-center">
    <div className="text-sm text-gray-600">Viva</div>
    <div className="font-bold">
      {mark.VivaObtainMarks} / {mark.VivaMaxMarks}
    </div>
  </div>

</div>

<div className="text-center mb-4">
  <p className="text-sm text-gray-600">Total</p>
  <p className="text-xl font-bold text-gray-900">
    {(mark.TheoryObtainMarks || 0)
    + (mark.PracticaObtainMarks || 0)
    + (mark.AssignmentObtainMarks || 0)
    + (mark.VivaObtainMarks || 0)}
    {" / "}
    {mark.MaximumMarks}
  </p>
</div>


                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Percentage</span>
                    <span className="font-semibold">{mark.Percentage}%</span>
                  </div>
                  <Progress 
                    value={mark.Percentage} 
                    className={`h-2 ${
                      mark.Percentage >= 75 ? 'bg-green-100 [&>div]:bg-green-500' :
                      mark.Percentage >= 50 ? 'bg-amber-100 [&>div]:bg-amber-500' :
                      'bg-red-100 [&>div]:bg-red-500'
                    }`}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// Enhanced Dashboard Skeleton
/* ======================================================
   MY CERTIFICATES TAB
   Shows permanently stored certificates retrieved from the
   database — the same certificate stays available on every
   login, and is never regenerated on view.
====================================================== */
// Students are only shown certificates generated from the
// background-image templates (plain templates have no background).
const IMAGE_CERTIFICATE_TYPES = ["diploma_with_image", "certificate_with_image"];

function CertificatesTab({ certificates, formatDate }: any) {
  const xmas = isDecorationsActive();
  certificates = (certificates || []).filter((c: any) =>
    IMAGE_CERTIFICATE_TYPES.includes(c.CertificateType)
  );
  const typeLabels: Record<string, string> = {
    basic: "Basic Certificate",
    account: "Accounts Certificate",
    diploma: "Diploma Certificate",
    diploma_with_image: "Diploma With Image",
    certificate_with_image: "Certificate With Image",
  };

  const viewCertificate = (cert: any) => {
    window.open(
      `/api/student/certificates/download/${cert.CertificateId}?format=pdf&inline=1`,
      "_blank"
    );
  };

  const downloadCertificate = (cert: any) => {
    const a = document.createElement("a");
    a.href = `/api/student/certificates/download/${cert.CertificateId}?format=pdf`;
    a.download = `${cert.CertificateNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast.success(`Downloading ${cert.CertificateNumber}`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">My Certificates</h2>
          <p className="text-gray-600 mt-1">
            Your officially issued certificates — available anytime, even after
            logging out and back in
          </p>
        </div>
      </div>

      {certificates.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No Certificates Yet"
          description="Once your certificate is generated it will appear here permanently"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {certificates.map((cert: any, index: number) => (
            <motion.div
              key={cert.CertificateId}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card
                className={`relative overflow-hidden shadow-lg rounded-2xl bg-white/90 backdrop-blur-sm h-full ${
                  xmas ? "border border-rose-100/90" : "border-0"
                }`}
              >
                {xmas && (
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#8F1025] via-[#C8102E] to-[#E6B75A]" />
                )}
                <CardContent className="p-6 flex flex-col h-full">
                  <div className="flex items-start justify-between mb-4">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-lg ${
                        xmas
                          ? "bg-gradient-to-br from-[#C8102E] to-[#8F1025]"
                          : "bg-gradient-to-br from-amber-500 to-orange-500"
                      }`}
                    >
                      <Award className="h-6 w-6 text-white" />
                    </div>
                    <Badge
                      className={
                        cert.Status === "Issued"
                          ? "bg-green-100 text-green-700 hover:bg-green-100"
                          : "bg-red-100 text-red-700 hover:bg-red-100"
                      }
                    >
                      {cert.Status}
                    </Badge>
                  </div>

                  <h3 className="font-bold text-lg text-gray-900">
                    {cert.CourseName || "Course Certificate"}
                  </h3>
                  <p className="text-sm text-gray-600 mb-3">
                    {typeLabels[cert.CertificateType] || cert.CertificateType}
                    {cert.Grade ? ` • Grade ${cert.Grade}` : ""}
                  </p>

                  <div
                    className={`rounded-lg px-3 py-2 mb-4 border ${
                      xmas
                        ? "bg-rose-50/80 border-rose-100"
                        : "bg-amber-50 border-amber-100"
                    }`}
                  >
                    <p className="text-xs text-gray-500">Certificate ID</p>
                    <p
                      className={`font-mono text-sm font-semibold ${
                        xmas ? "text-[#C8102E]" : "text-amber-700"
                      }`}
                    >
                      {cert.CertificateNumber}
                    </p>
                  </div>

                  <div className="flex items-center text-xs text-gray-500 mb-4 space-x-4">
                    <span className="flex items-center">
                      <Calendar className="h-3.5 w-3.5 mr-1" />
                      Issued: {formatDate(cert.IssueDate || cert.CreatedOn)}
                    </span>
                  </div>

                  <div className="mt-auto flex gap-2">
                    <Button
                      variant="outline"
                      className={
                        xmas
                          ? "flex-1 border-rose-200 text-[#8F1025] hover:bg-rose-50"
                          : "flex-1"
                      }
                      onClick={() => viewCertificate(cert)}
                    >
                      <Eye className="h-4 w-4 mr-2" /> View
                    </Button>
                    <Button
                      className={
                        xmas
                          ? "flex-1 bg-gradient-to-r from-[#C8102E] to-[#8F1025] hover:from-[#A30B24] hover:to-[#740B1D] text-white"
                          : "flex-1 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
                      }
                      onClick={() => downloadCertificate(cert)}
                    >
                      <Download className="h-4 w-4 mr-2" /> Download
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

function DashboardSkeleton() {
  const xmas = isDecorationsActive();
  const skelClass = xmas ? "bg-rose-100/80" : "bg-amber-100";

  return (
    <div
      className={`min-h-screen ${
        xmas
          ? "bg-gradient-to-br from-rose-50/70 via-[#F8FAFC] to-red-50/60"
          : "bg-gradient-to-br from-amber-50 to-orange-50"
      }`}
    >
      

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Welcome Header Skeleton */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-3">
              <Skeleton className={`h-8 w-64 ${skelClass}`} />
              <Skeleton className={`h-4 w-48 ${skelClass}`} />
            </div>
            <Skeleton className={`h-10 w-32 ${skelClass} rounded-lg`} />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar Skeleton */}
          <div className="lg:col-span-1">
            <Card className="border-0 rounded-2xl bg-white/80">
              <CardContent className="p-6">
                {/* Profile Skeleton */}
                <div className="flex flex-col items-center mb-8">
                  <Skeleton className={`h-24 w-24 rounded-2xl mb-4 ${skelClass}`} />
                  <Skeleton className={`h-6 w-32 mb-2 ${skelClass}`} />
                  <Skeleton className={`h-4 w-24 mb-2 ${skelClass}`} />
                  <Skeleton className={`h-6 w-20 ${skelClass} rounded-full`} />
                </div>

                {/* Navigation Skeleton */}
                <div className="space-y-2">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <Skeleton key={i} className={`h-12 w-full rounded-xl ${skelClass}`} />
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content Skeleton */}
          <div className="lg:col-span-3 space-y-6">
            {/* Stats Grid Skeleton */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <Card key={i} className="border-0 rounded-2xl bg-white/80">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <Skeleton className={`h-12 w-12 rounded-xl ${skelClass}`} />
                      <Skeleton className={`h-6 w-12 rounded-full ${skelClass}`} />
                    </div>
                    <Skeleton className={`h-8 w-20 mb-2 ${skelClass}`} />
                    <Skeleton className={`h-4 w-32 mb-4 ${skelClass}`} />
                    <div className="space-y-2">
                      <Skeleton className={`h-2 w-full ${skelClass} rounded-full`} />
                      <div className="flex justify-between">
                        <Skeleton className={`h-3 w-16 ${skelClass}`} />
                        <Skeleton className={`h-3 w-8 ${skelClass}`} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Content Grid Skeleton */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[1, 2].map((i) => (
                <Card key={i} className="border-0 rounded-2xl bg-white/80">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Skeleton className={`h-5 w-5 ${skelClass}`} />
                        <Skeleton className={`h-5 w-24 ${skelClass}`} />
                      </div>
                      <Skeleton className={`h-8 w-16 ${skelClass} rounded-lg`} />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {[1, 2, 3].map((j) => (
                      <div key={j} className="flex items-center p-4">
                        <Skeleton className={`h-12 w-12 rounded-lg ${skelClass}`} />
                        <div className="ml-4 flex-1 space-y-2">
                          <Skeleton className={`h-4 w-32 ${skelClass}`} />
                          <Skeleton className={`h-3 w-24 ${skelClass}`} />
                        </div>
                        <Skeleton className={`h-6 w-16 ${skelClass} rounded-full`} />
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Add missing icon component
function RefreshCw(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}