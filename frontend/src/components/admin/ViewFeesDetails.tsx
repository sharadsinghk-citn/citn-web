"use client";

import { useState, useEffect } from "react";
import { X, CreditCard, Calendar, User, BookOpen, AlertCircle } from "lucide-react";

interface ViewFeeDetailsProps {
  studentId: number;
  studentName: string;
  onClose: () => void;
}

export default function ViewFeeDetails({ studentId, studentName, onClose }: ViewFeeDetailsProps) {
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
          totalDue: 0, // We don't know the total fee without summary
          lastPayment: feeHistory.length > 0 
            ? feeHistory[feeHistory.length - 1].ReceivedDate 
            : "",
          totalPayments: feeHistory.length,
          totalFee: totalPaid, // Assume all paid if we don't have total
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
      <div className="absolute left-0 top-full mt-1 w-96 bg-white border rounded-xl shadow-xl p-4 z-50">
        <div className="flex justify-between items-center mb-4">
          <h3 className="font-semibold">Loading...</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X size={16} />
          </button>
        </div>
        <div className="flex justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute left-0 top-full mt-1 w-96 bg-white border rounded-xl shadow-xl z-50">
      {/* Header */}
      <div className="p-4 border-b bg-gray-50 rounded-t-xl">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2">
            <User size={16} className="text-gray-600" />
            <h3 className="font-semibold">{studentName}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-200 rounded"
          >
            <X size={16} />
          </button>
        </div>
        <p className="text-xs text-gray-500 mt-1">Student ID: {studentId}</p>
        {error && (
          <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-700 flex items-center gap-1">
            <AlertCircle size={12} />
            {error}
          </div>
        )}
      </div>

      {/* Summary */}
      <div className="p-4 border-b">
        <h4 className="font-medium text-sm text-gray-700 mb-3">Fee Summary</h4>
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-green-50 p-3 rounded-lg border border-green-200">
            <div className="flex items-center gap-2">
              <CreditCard size={14} className="text-green-600" />
              <span className="text-sm font-medium">Total Paid</span>
            </div>
            <p className="text-lg font-bold mt-1">
              {formatCurrency(summary.totalPaid)}
            </p>
          </div>
          <div className="bg-red-50 p-3 rounded-lg border border-red-200">
            <div className="flex items-center gap-2">
              <CreditCard size={14} className="text-red-600" />
              <span className="text-sm font-medium">Pending</span>
            </div>
            <p className="text-lg font-bold mt-1">
              {formatCurrency(summary.totalDue)}
            </p>
          </div>
          <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
            <div className="flex items-center gap-2">
              <Calendar size={14} className="text-blue-600" />
              <span className="text-sm font-medium">Last Payment</span>
            </div>
            <p className="text-sm font-medium mt-1">
              {formatDate(summary.lastPayment)}
            </p>
          </div>
          <div className="bg-purple-50 p-3 rounded-lg border border-purple-200">
            <div className="flex items-center gap-2">
              <BookOpen size={14} className="text-purple-600" />
              <span className="text-sm font-medium">Payments</span>
            </div>
            <p className="text-lg font-bold mt-1">{summary.totalPayments}</p>
          </div>
        </div>
      </div>

      {/* Payment History */}
      <div className="p-4 max-h-80 overflow-y-auto">
        <div className="flex justify-between items-center mb-3">
          <h4 className="font-medium text-sm text-gray-700">Payment History</h4>
          <span className="text-xs text-gray-500">
            {feeHistory.length} {feeHistory.length === 1 ? 'payment' : 'payments'}
          </span>
        </div>
        
        {feeHistory.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <CreditCard size={32} className="mx-auto mb-2" />
            <p className="text-sm">No payment history found</p>
            <p className="text-xs mt-1">This student hasn't made any payments yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {feeHistory.map((payment: any, index: number) => (
              <div
                key={index}
                className="border rounded-lg p-3 hover:bg-gray-50 transition-colors"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-xs font-medium">
                        {payment.InstallmentNo ? `Installment ${payment.InstallmentNo}` : 'Payment'}
                      </span>
                      {payment.ModeofPayment && (
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs">
                          {payment.ModeofPayment}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium">
                      {formatCurrency(payment.CourseFees || payment.NetAmount || 0)}
                    </p>
                    {payment.Discount > 0 && (
                      <p className="text-xs text-gray-500 mt-0.5">
                        Discount: {formatCurrency(payment.Discount)}
                      </p>
                    )}
                    {payment.CourseName && (
                      <p className="text-xs text-gray-600 mt-1 truncate">
                        {payment.CourseName}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    {payment.ReceivedDate && (
                      <p className="text-xs text-gray-500">
                        {formatDate(payment.ReceivedDate)}
                      </p>
                    )}
                    {payment.RecievedBy && (
                      <p className="text-xs text-gray-500 mt-1">
                        By: {payment.RecievedBy}
                      </p>
                    )}
                    {payment.StudentCourseFeesId && (
                      <p className="text-xs text-gray-400 mt-1">
                        ID: {payment.StudentCourseFeesId}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="p-4 border-t bg-gray-50 rounded-b-xl">
        <div className="flex gap-2">
          <button
            onClick={() => window.location.href = `/admin/fees/collect?studentId=${studentId}`}
            className="flex-1 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800 transition-colors"
          >
            Collect New Payment
          </button>
          <button
            onClick={() => window.open(`/api/fees/receipt/${studentId}`, "_blank")}
            className="px-3 py-2 border text-sm rounded-lg hover:bg-gray-100 transition-colors"
          >
            Generate Receipt
          </button>
        </div>
      </div>
    </div>
  );
}