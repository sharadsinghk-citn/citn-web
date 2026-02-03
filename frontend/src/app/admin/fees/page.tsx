"use client";

import { useState, useEffect } from "react";
import DataTable from "@/components/admin/DataTable";
import {
  Plus,
  Download,
  CreditCard,
  Calendar,
  TrendingUp,
  TrendingDown,
  Eye,
  Trash2,
  X,
  User,
  BookOpen,
  AlertCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { a } from "framer-motion/client";
import EditFeeModal from "@/components/admin/EditFeeModal";
import { Edit } from "lucide-react";


export default function FeesPage() {
  const router = useRouter();
  const [fees, setFees] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalEarnings: 0,
    pendingAmount: 0,
    paidAmount: 0,
    totalStudents: 0,
    currentMonth: 0,
    lastMonth: 0,
    last3Months: 0,
    currentYear: 0,
  });
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    year: "all",
    period: "all",
    month: "all",
  });
  const [editPayment, setEditPayment] = useState<any | null>(null);
  const [availableYears, setAvailableYears] = useState<string[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<any | null>(null);
  const [selectedStudentDetails, setSelectedStudentDetails] = useState<{
    studentId: number;
    studentName: string;
  } | null>(null);

  useEffect(() => {
    fetchFeeYears();
    fetchFeesAndStats();
  }, [filters]);

  /* ================= FETCH YEARS ================= */
  const fetchFeeYears = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("/api/fees/years", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setAvailableYears(data.map((y: number) => y.toString()));
    } catch (err) {
      console.error("Failed to fetch years", err);
    }
  };

  /* ================= FETCH BOTH ================= */
  const fetchFeesAndStats = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      
      // Build query string
      const params = new URLSearchParams();
      if (filters.year !== "all") params.append("year", filters.year);
      if (filters.period !== "all") params.append("period", filters.period);
      if (filters.month !== "all") params.append("month", filters.month);

      const [auditRes, pendingRes, earningsRes] = await Promise.all([
        fetch(`/api/fees/audit/fees/history?${params}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch("/api/fees/audit/students/pending-fees", {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch("/api/fees/earnings", {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      const auditData = await auditRes.json();
      const pendingData = await pendingRes.json();
      const earningsData = await earningsRes.json();

      // Process fees data
      const feesData = auditData.paymentHistory || [];
setFees(
  feesData.map((fee: any, index: number) => ({
    ...fee,
    _rowId: `${fee.StudentCourseFeesId}-${index}`, // unique key
    NetAmount: (fee.CourseFees || 0) - (fee.Discount || 0),
  }))
);


      // Calculate stats
      const totalEarnings = auditData.summary?.totalEarnings || 0;
      const currentMonthEarnings = auditData.summary?.currentMonthEarnings || 0;
      const currentYearEarnings = auditData.summary?.currentYearEarnings || 0;
      
      // Calculate last month earnings
      const lastMonthEarnings = feesData
        .filter((f: any) => {
          const date = new Date(f.ReceivedDate);
          const now = new Date();
          const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          return date >= lastMonth && date < new Date(now.getFullYear(), now.getMonth(), 1);
        })
        .reduce((sum: number, f: any) => sum + (f.CourseFees || 0) - (f.Discount || 0), 0);

      // Calculate last 3 months earnings
      const last3MonthsEarnings = feesData
        .filter((f: any) => {
          const date = new Date(f.ReceivedDate);
          const now = new Date();
          const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
          return date >= threeMonthsAgo;
        })
        .reduce((sum: number, f: any) => sum + (f.CourseFees || 0) - (f.Discount || 0), 0);

      setStats({
        totalEarnings,
        pendingAmount: pendingData.totalPending || 0,
        paidAmount: totalEarnings,
        totalStudents: new Set(feesData.map((p: any) => p.StudentId)).size,
        currentMonth: currentMonthEarnings,
        lastMonth: lastMonthEarnings,
        last3Months: last3MonthsEarnings,
        currentYear: currentYearEarnings,
      });
    } catch (err) {
      console.error("Failed to fetch fee data", err);
    } finally {
      setLoading(false);
    }
  };

  /* ================= DELETE PAYMENT ================= */
  const handleDeletePayment = async (paymentId: number) => {
    if (!confirm("Are you sure you want to permanently delete this payment? This action cannot be undone.")) {
      return;
    }

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`/api/fees/${paymentId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.ok) {
        alert("Payment deleted successfully");
        fetchFeesAndStats(); // Refresh data
      } else {
        const error = await res.json();
        alert(`Error: ${error.message}`);
      }
    } catch (err) {
      console.error("Delete error:", err);
      alert("Failed to delete payment");
    }
  };

  /* ================= EXPORT ================= */
  const handleExport = () => {
    if (fees.length === 0) {
      alert("No data to export");
      return;
    }

    const csvData = fees.map(fee => ({
      "Receipt No": fee.StudentCourseFeesId,
      "Student": fee.StudentName,
      "Course": fee.CourseName,
      "Amount": fee.CourseFees,
      "Discount": fee.Discount,
      "Net Amount": fee.NetAmount,
      "Payment Mode": fee.ModeofPayment,
      "Received By": fee.RecievedBy,
      "Date": new Date(fee.ReceivedDate).toLocaleDateString(),
    }));

    const csv = [
      Object.keys(csvData[0]).join(","),
      ...csvData.map(row => Object.values(row).join(","))
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fees-export-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  /* ================= TABLE COLUMNS ================= */
  const columns = [
{ header: "Receipt No", accessor: "_rowId", hidden: true },
    { 
      header: "Student", 
      accessor: "StudentName",
cell: (value: string, row: any) => (
  <button
    onClick={() =>
      setSelectedStudentDetails({
        studentId: row.StudentId,
        studentName: row.StudentName,
      })
    }
    className="text-left text-blue-600 hover:text-blue-800 hover:underline"
  >
    <div className="font-medium">{value}</div>

    <div className="text-xs text-gray-500">
      Reg: {row.RegistrationNumber || "N/A"}
    </div>
  </button>
)
    },
    { header: "Course", accessor: "CourseName" },
    {
      header: "Amount",
      accessor: "CourseFees",
      cell: (v: number) => `₹${v?.toLocaleString("en-IN") || "0"}`,
    },
    {
      header: "Discount",
      accessor: "Discount",
      cell: (v: number) => `₹${v?.toLocaleString("en-IN") || "0"}`,
    },
    {
      header: "Net Amount",
      accessor: "NetAmount",
      cell: (v: number) => `₹${v?.toLocaleString("en-IN") || "0"}`,
    },
    { header: "Payment Mode", accessor: "ModeofPayment" },
    { header: "Received By", accessor: "RecievedBy" },
    {
      header: "Date",
      accessor: "ReceivedDate",
      cell: (v: string) =>
        v ? new Date(v).toLocaleDateString("en-IN") : "-",
    },
    {
      header: "Actions",
      accessor: "StudentCourseFeesId",
      cell: (id: number, row: any) => (
        <div className="flex gap-1">
          <button
            onClick={() => setSelectedPayment(row)}
            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
            title="View Details"
          >
            <Eye size={14} />
          </button>
          <button
  onClick={() => setEditPayment(row)}
  className="p-1.5 text-yellow-600 hover:bg-yellow-50 rounded"
  title="Edit"
>
  <Edit size={14} />
</button>

          <button
            onClick={() => window.open(`/api/fees/receipt/${id}`, "_blank")}
            className="p-1.5 text-green-600 hover:bg-green-50 rounded"
            title="Download Receipt"
          >
            <Download size={14} />
          </button>
          <button
            onClick={() => handleDeletePayment(id)}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded"
            title="Delete Payment"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ),
    },
  ];

  /* ================= UI ================= */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Fee Management</h1>
          <p className="text-gray-600">Complete payment history and management</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleExport}
            className="flex items-center gap-2 px-4 py-2 border rounded-lg hover:bg-gray-50"
          >
            <Download size={16} />
            Export
          </button>
          <button
            onClick={() => window.location.href = "/admin/fees/collect"}
            className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
          >
            <Plus size={16} />
            Collect Fee
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard
          title="Total Earnings"
          value={stats.totalEarnings}
          icon={<CreditCard size={20} />}
          color="green"
          trend={stats.currentMonth > 0 ? "up" : "down"}
          subtitle={`₹${stats.currentMonth.toLocaleString()} this month`}
        />
     
        <StatCard
          title="Last 3 Months"
          value={stats.last3Months}
          icon={<Calendar size={20} />}
          color="blue"
          subtitle="Quarterly earnings"
        />
        <StatCard
          title="This Year"
          value={stats.currentYear}
          icon={<TrendingUp size={20} />}
          color="purple"
          subtitle="Year-to-date"
        />
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border rounded-lg p-4">
          <p className="text-sm text-gray-500">This Month</p>
          <p className="text-xl font-bold mt-1">
            ₹{stats.currentMonth.toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {new Date().toLocaleString('default', { month: 'long' })}
          </p>
        </div>
        <div className="bg-white border rounded-lg p-4">
          <p className="text-sm text-gray-500">Last Month</p>
          <p className="text-xl font-bold mt-1">
            ₹{stats.lastMonth.toLocaleString("en-IN")}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {new Date(new Date().setMonth(new Date().getMonth() - 1)).toLocaleString('default', { month: 'long' })}
          </p>
        </div>
        <div className="bg-white border rounded-lg p-4">
          <p className="text-sm text-gray-500">Paid Students</p>
          <p className="text-xl font-bold mt-1">{stats.totalStudents}</p>
          <p className="text-xs text-gray-400 mt-1">Total transactions</p>
        </div>
      </div>

      {/* Filters 
      <div className="bg-white rounded-xl border p-4">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Year
            </label>
            <select
              value={filters.year}
              onChange={(e) => setFilters({...filters, year: e.target.value})}
              className="border rounded-lg px-3 py-2 text-sm w-32"
            >
              <option value="all">All Years</option>
              {availableYears.map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Period
            </label>
            <select
              value={filters.period}
              onChange={(e) => setFilters({...filters, period: e.target.value})}
              className="border rounded-lg px-3 py-2 text-sm w-40"
            >
              <option value="all">All Time</option>
              <option value="this_month">This Month</option>
              <option value="last_month">Last Month</option>
              <option value="last_3_months">Last 3 Months</option>
              <option value="this_year">This Year</option>
              <option value="last_year">Last Year</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Month
            </label>
            <select
              value={filters.month}
              onChange={(e) => setFilters({...filters, month: e.target.value})}
              className="border rounded-lg px-3 py-2 text-sm w-40"
            >
              <option value="all">All Months</option>
              <option value="1">January</option>
              <option value="2">February</option>
              <option value="3">March</option>
              <option value="4">April</option>
              <option value="5">May</option>
              <option value="6">June</option>
              <option value="7">July</option>
              <option value="8">August</option>
              <option value="9">September</option>
              <option value="10">October</option>
              <option value="11">November</option>
              <option value="12">December</option>
            </select>
          </div>

          <button
            onClick={() => setFilters({year: "all", period: "all", month: "all"})}
            className="px-4 py-2 text-sm border rounded-lg hover:bg-gray-50"
          >
            Clear Filters
          </button>
        </div>
      </div> */}

      {/* Table */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="p-4 border-b flex justify-between items-center">
          <div>
            <h2 className="text-lg font-semibold">Payment History</h2>
            <p className="text-sm text-gray-500">
              {fees.length} payments found
              {filters.year !== "all" && ` • Year: ${filters.year}`}
              {filters.period !== "all" && ` • Period: ${filters.period.replace('_', ' ')}`}
              {filters.month !== "all" && ` • Month: ${new Date(2000, parseInt(filters.month) - 1).toLocaleString('default', { month: 'long' })}`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">
              Click <Eye size={14} className="inline mx-1" /> to view details
            </span>
          </div>
        </div>
        
        <DataTable
          columns={columns}
          data={fees}
          loading={loading}
          searchable={true}
          pagination={true}
          pageSize={10}
        />
      </div>

      {/* Payment Details Modal */}
      {selectedPayment && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-3xl rounded-xl shadow-xl overflow-hidden">
            {/* HEADER */}
            <div className="p-4 border-b flex justify-between items-center">
              <h2 className="text-lg font-semibold">
                Payment Details – #{selectedPayment.StudentCourseFeesId}
              </h2>
              <button 
                onClick={() => setSelectedPayment(null)} 
                className="p-2 hover:bg-gray-100 rounded"
              >
                <X size={18} />
              </button>
            </div>

            {/* BODY */}
            <div className="p-6 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-gray-500">Student</p>
                <p className="font-medium">{selectedPayment.StudentName}</p>
<p className="text-xs text-gray-500">
  Reg: {selectedPayment.RegistrationNumber || "N/A"}
</p>

              </div>
              <div>
                <p className="text-gray-500">Course</p>
                <p className="font-medium">{selectedPayment.CourseName}</p>
              </div>
              <div>
                <p className="text-gray-500">Amount Paid</p>
                <p className="font-medium">₹{selectedPayment.CourseFees?.toLocaleString("en-IN")}</p>
              </div>
              <div>
                <p className="text-gray-500">Discount</p>
                <p className="font-medium">₹{selectedPayment.Discount?.toLocaleString("en-IN") || 0}</p>
              </div>
              <div>
                <p className="text-gray-500">Net Amount</p>
                <p className="font-medium">₹{selectedPayment.NetAmount?.toLocaleString("en-IN")}</p>
              </div>
              <div>
                <p className="text-gray-500">Payment Mode</p>
                <p className="font-medium">{selectedPayment.ModeofPayment}</p>
              </div>
              <div>
                <p className="text-gray-500">Received Date</p>
                <p className="font-medium">
                  {selectedPayment.ReceivedDate ? new Date(selectedPayment.ReceivedDate).toLocaleDateString("en-IN") : "-"}
                </p>
              </div>
              <div>
                <p className="text-gray-500">Received By</p>
                <p className="font-medium">{selectedPayment.RecievedBy}</p>
              </div>
            </div>

            {/* FOOTER */}
            <div className="p-4 border-t flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (selectedPayment) {
                    router.push(`/admin/students/${selectedPayment.StudentId}/fee-history`);
                  }
                }}
                className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                disabled={!selectedPayment}
              >
                View Fee History
              </button>
              <button
                onClick={() =>
                  window.open(
                    `/api/fees/receipt/${selectedPayment.StudentCourseFeesId}`,
                    "_blank"
                  )
                }
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
              >
                <Download size={16} />
                View Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Fee Details Modal */}
      {selectedStudentDetails && (
        <StudentFeeDetailsModal
          studentId={selectedStudentDetails.studentId}
          studentName={selectedStudentDetails.studentName}
          onClose={() => setSelectedStudentDetails(null)}
        />
      )}
      {/* Edit Payment Modal */}
{editPayment && (
  <EditFeeModal
    payment={editPayment}
    onClose={() => setEditPayment(null)}
    onUpdated={fetchFeesAndStats}
  />
)}
    </div>
  );
}

/* ================= STAT CARD COMPONENT ================= */
function StatCard({
  title,
  value,
  icon,
  color,
  trend,
  subtitle,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  trend?: "up" | "down";
  subtitle?: string;
}) {
  const colorClasses = {
    green: "bg-green-50 text-green-700 border-green-200",
    red: "bg-red-50 text-red-700 border-red-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    purple: "bg-purple-50 text-purple-700 border-purple-200",
    orange: "bg-orange-50 text-orange-700 border-orange-200",
  };

  return (
    <div className={`border rounded-xl p-4`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">{title}</p>
          <p className="text-2xl font-bold mt-2">
            ₹{value.toLocaleString("en-IN")}
          </p>
          {subtitle && (
            <p className="text-xs opacity-75 mt-1">{subtitle}</p>
          )}
        </div>
        <div className="p-2 rounded-lg bg-white bg-opacity-50">
          {icon}
        </div>
      </div>
    </div>
  );
}

/* ================= STUDENT FEE DETAILS MODAL ================= */
function StudentFeeDetailsModal({
  studentId,
  studentName,
  onClose,
}: {
  studentId: number;
  studentName: string;
  onClose: () => void;
}) {
  const [feeHistory, setFeeHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState({
    totalPaid: 0,
    totalDue: 0,
    lastPayment: "",
    totalPayments: 0,
    totalFee: 0,
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (studentId) {
      fetchFeeDetails();
    }
  }, [studentId]);

  const fetchFeeDetails = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const token = localStorage.getItem("token");
      
      // Try to fetch both endpoints
      const [historyRes, summaryRes] = await Promise.allSettled([
        fetch(`/api/fees/installments/${studentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`/api/fees/summary/${studentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      // Handle history response
      if (historyRes.status === 'fulfilled' && historyRes.value.ok) {
        const historyData = await historyRes.value.json();
        setFeeHistory(historyData.installments || historyData || []);
      } else {
        console.warn("Failed to fetch installment history");
        setFeeHistory([]);
      }

      // Handle summary response
      if (summaryRes.status === 'fulfilled' && summaryRes.value.ok) {
        const summaryData = await summaryRes.value.json();
        setSummary({
          totalPaid: summaryData.TotalPaid || summaryData.totalPaid || 0,
          totalDue: summaryData.PendingFee || summaryData.pendingFee || 0,
          lastPayment: summaryData.LastPaymentDate || summaryData.lastPaymentDate || "",
          totalPayments: summaryData.totalPayments || feeHistory.length || 0,
          totalFee: summaryData.TotalFee || summaryData.totalFee || 0,
        });
      } else {
        console.warn("Failed to fetch fee summary");
        // Try to calculate from history data
        const totalPaid = feeHistory.reduce((sum, payment) => 
          sum + ((payment.CourseFees || 0) - (payment.Discount || 0)), 0
        );
        setSummary({
          totalPaid,
          totalDue: 0,
          lastPayment: feeHistory.length > 0 
            ? feeHistory[feeHistory.length - 1].ReceivedDate 
            : "",
          totalPayments: feeHistory.length,
          totalFee: totalPaid,
        });
      }

    } catch (err) {
      console.error("Failed to fetch fee details", err);
      setError("Unable to load fee details. Please try again.");
      
      // Set fallback data
      setFeeHistory([]);
      setSummary({
        totalPaid: 0,
        totalDue: 0,
        lastPayment: "",
        totalPayments: 0,
        totalFee: 0,
      });
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "None";
    try {
      return new Date(dateString).toLocaleDateString("en-IN");
    } catch {
      return dateString;
    }
  };

  const formatCurrency = (amount: number) => {
    return `₹${amount.toLocaleString("en-IN")}`;
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center">
        <div className="bg-white w-full max-w-2xl rounded-xl shadow-xl p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold">Loading...</h3>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded">
              <X size={18} />
            </button>
          </div>
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-900"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-4xl rounded-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="p-4 border-b bg-gray-50">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2">
              <User size={18} className="text-gray-600" />
              <h3 className="text-lg font-semibold">{studentName}</h3>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-200 rounded"
            >
              <X size={18} />
            </button>
          </div>
          <p className="text-sm text-gray-500 mt-1">Student ID: {studentId}</p>
          {error && (
            <div className="mt-2 p-3 bg-yellow-50 border border-yellow-200 rounded text-sm text-yellow-700 flex items-center gap-2">
              <AlertCircle size={16} />
              {error}
            </div>
          )}
        </div>

        {/* Summary */}
        <div className="p-6 border-b">
          <h4 className="font-medium text-gray-700 mb-4">Fee Summary</h4>
          <div className="grid grid-cols-4 md:grid-cols-3 gap-4">
            <div className="bg-green-50 p-4 rounded-lg border border-green-200">
              <div className="flex items-center gap-2">
                <CreditCard size={16} className="text-green-600" />
                <span className="font-medium">Total Paid</span>
              </div>
              <p className="text-xl font-bold mt-2">
                {formatCurrency(summary.totalPaid)}
              </p>
            </div>
            <div className="bg-red-50 p-4 rounded-lg border border-red-200">
              <div className="flex items-center gap-2">
                <CreditCard size={16} className="text-red-600" />
                <span className="font-medium">Pending</span>
              </div>
              <p className="text-xl font-bold mt-2">
                {formatCurrency(summary.totalDue)}
              </p>
            </div>
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <div className="flex items-center gap-2">
                <Calendar size={16} className="text-blue-600" />
                <span className="font-medium">Last Payment</span>
              </div>
              <p className="font-medium mt-2">
                {formatDate(summary.lastPayment)}
              </p>
            </div>
         
          </div>
        </div>

        {/* Payment History */}
        <div className="p-6 flex-1 overflow-y-auto">
          <div className="flex justify-between items-center mb-4">
            <h4 className="font-medium text-gray-700">Payment History</h4>
            <span className="text-sm text-gray-500">
              {feeHistory.length} {feeHistory.length === 1 ? 'payment' : 'payments'}
            </span>
          </div>
          
          {feeHistory.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <CreditCard size={32} className="mx-auto mb-3" />
              <p className="text-sm">No payment history found</p>
              <p className="text-xs mt-1">This student hasn't made any payments yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {feeHistory.map((payment: any, index: number) => (
                <a className="space-y-3"
                  key={payment.StudentCourseFeesId || index}
                  href={`/api/fees/receipt/${payment.StudentCourseFeesId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >

                  <div className="border mb-5 rounded-lg p-4 hover:bg-gray-50 transition-colors">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-medium">
                            {payment.InstallmentNo ? `Installment ${payment.InstallmentNo}` : 'Payment'}
                          </span>
                          {payment.ModeofPayment && (
                            <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                              {payment.ModeofPayment}
                            </span>
                          )}
                        </div>
                        <p className="text-lg font-semibold">
                          {formatCurrency(payment.CourseFees || payment.NetAmount || 0)}
                        </p>
                        {payment.Discount > 0 && (
                          <p className="text-sm text-gray-500 mt-1">
                            Discount: {formatCurrency(payment.Discount)}
                          </p>
                        )}
                        {payment.CourseName && (
                          <p className="text-sm text-gray-600 mt-1">
                            {payment.CourseName}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        {payment.ReceivedDate && (
                          <p className="text-sm text-gray-500">
                            {formatDate(payment.ReceivedDate)}
                          </p>
                        )}
                        {payment.RecievedBy && (
                          <p className="text-sm text-gray-500 mt-2">
                            By: {payment.RecievedBy}
                          </p>
                        )}
                        {payment.StudentCourseFeesId && (
                          <p className="text-xs text-gray-400 mt-2">
                            Receipt ID: {payment.StudentCourseFeesId}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-6 border-t bg-gray-50">
          <div className="flex gap-3">
            <button
              onClick={() => window.location.href = `/admin/fees/collect?studentId=${studentId}`}
              className="flex-1 px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium"
            >
              Collect New Payment
            </button>
     
          </div>
        </div>
      </div>
    </div>
  );
}