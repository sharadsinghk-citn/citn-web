"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Search, User } from "lucide-react";
import { toast } from "react-toastify";

export default function CollectFeePage() {
  const router = useRouter();
  const [autoSelected, setAutoSelected] = useState(false);
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  
  const [students, setStudents] = useState<any[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<any[]>([]);
  const [studentCourses, setStudentCourses] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [installmentInfo, setInstallmentInfo] = useState<any>(null);

  const [formData, setFormData] = useState({
    studentId: "",
    courseId: "",
    CourseFees: "",
    Discount: "0",
    ModeofPayment: "Cash",
    ChequeNo: "",
    RecievedBy: "Admin",
    InstallmentNo: "1",
    PaymentDate: new Date().toISOString().split("T")[0],
    Remarks: "",
  });

  const [pendingAmount, setPendingAmount] = useState<number>(0);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  /* ================= INITIALIZATION ================= */
useEffect(() => {
  fetchStudents();
}, []);
useEffect(() => {
  if (!students.length) return;

  const sid = searchParams.get("studentId");

  if (sid && !autoSelected) {
    onStudentSelect(sid);
    setAutoSelected(true);   // 🔥 taaki dobara na ho
    setSearchQuery("");      // optional: search clear
  }
}, [students, searchParams, autoSelected]);



  /* ================= FETCH ALL STUDENTS ================= */
  const fetchStudents = async () => {
    try {
      const res = await fetch("/api/admin/students");
      const data = await res.json();
      const active = Array.isArray(data) 
        ? data.filter((s: any) => s.Active === 1 || s.Active === true) 
        : [];
      setStudents(active);
      setFilteredStudents(active);
    } catch {
      toast.error("Failed to load students");
    }
  };

  /* ================= SEARCH STUDENTS ================= */
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredStudents(students);
      return;
    }
    
    const query = searchQuery.toLowerCase();
    const filtered = students.filter(s =>
      `${s.StudentFirstName || ''} ${s.StudentLastName || ''} ${s.RegistrationNumber || ''}`
        .toLowerCase()
        .includes(query)
    );
    setFilteredStudents(filtered);
  }, [searchQuery, students]);

  /* ================= STUDENT SELECTION ================= */
  const onStudentSelect = async (id: string) => {
    const student = students.find(s => s.StudentId == id);
    if (!student) return;

    setSelectedStudent(student);
    setStudentCourses([]);
    setPayments([]);
    setPendingAmount(0);
    setPhotoUrl(null);
    setInstallmentInfo(null);

    setFormData(prev => ({
      ...prev,
      studentId: id,
      courseId: "",
      CourseFees: "",
      Discount: "0",
      InstallmentNo: "1",
    }));

    try {
      // Fetch student photo
      fetchStudentPhoto(id);
      
      // Fetch enrolled courses
      const courseRes = await fetch(`/api/admin/students/courses/${id}`);
      if (courseRes.ok) {
        const courses = await courseRes.json();
        setStudentCourses(Array.isArray(courses) ? courses : []);
      }

      // Fetch payment history
      const payRes = await fetch(`/api/fees/installments/${id}`);
      if (payRes.ok) {
        const payData = await payRes.json();
        // Handle different response formats
        let paymentsArray: any[] = [];
        if (Array.isArray(payData)) {
          paymentsArray = payData;
        } else if (payData && Array.isArray(payData.installments)) {
          paymentsArray = payData.installments;
        } else if (payData && payData.installments && typeof payData.installments === 'object') {
          // Convert object to array if needed
          paymentsArray = Object.values(payData.installments);
        }
        setPayments(paymentsArray);
      }

      // Fetch installment status
      try {
        const statusRes = await fetch(`/api/fees/status/${id}`);
        if (statusRes.ok) {
          const status = await statusRes.json();
          setInstallmentInfo(status);

          if (status?.nextInstallmentNo) {
            setFormData(prev => ({
              ...prev,
              InstallmentNo: status.nextInstallmentNo.toString(),
            }));
          }
        }
      } catch (statusError) {
        console.log("Installment status endpoint might not exist");
      }
    } catch (error) {
      toast.warn("Could not load student details");
    }
  };

  /* ================= FETCH STUDENT PHOTO ================= */
  const fetchStudentPhoto = async (studentId: string) => {
    try {
      const res = await fetch(`/api/admin/students/${studentId}/photo`);
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        setPhotoUrl(url);
      }
    } catch {
      // Use default avatar if photo not available
      setPhotoUrl(null);
    }
  };

  /* ================= COURSE SELECTION ================= */
  const onCourseSelect = (courseId: string) => {
    const course = studentCourses.find(c => c.CourseId == courseId);
    if (!course) return;

    // Ensure payments is an array
    const paymentsArray = Array.isArray(payments) ? payments : [];
    
    // Calculate paid amount for this specific course
    const paidForCourse = paymentsArray
      .filter(p => p && p.CourseId == courseId)
      .reduce(
        (sum, p) =>
          sum + ((p.CourseFees || 0) - (p.Discount || 0)),
        0
      );

    const pending = Math.max(
      (course.CourseFees || 0) - paidForCourse,
      0
    );

    // Calculate next installment number for this course
    const coursePayments = paymentsArray.filter(p => p && p.CourseId == courseId);
    const nextInstallment = coursePayments.length + 1;

    setPendingAmount(pending);

    setFormData(prev => ({
      ...prev,
      courseId,
      CourseFees: pending.toString(),
      InstallmentNo: nextInstallment.toString(),
    }));

    toast.info(`Pending Fee: ₹${pending.toLocaleString("en-IN")}`);
  };

  /* ================= CALCULATE INSTALLMENT SUMMARY ================= */
  const getInstallmentSummary = () => {
    if (!selectedStudent || !formData.courseId) return null;
    
    const course = studentCourses.find(c => c.CourseId == formData.courseId);
    if (!course) return null;
    
    const paymentsArray = Array.isArray(payments) ? payments : [];
    const coursePayments = paymentsArray.filter(p => p && p.CourseId == formData.courseId);
    const totalPaid = coursePayments.reduce((sum, p) => sum + ((p.CourseFees || 0) - (p.Discount || 0)), 0);
    const remaining = Math.max((course.CourseFees || 0) - totalPaid, 0);
    
    return {
      totalFees: course.CourseFees || 0,
      totalPaid,
      remaining,
      installments: coursePayments.length,
    };
  };

  /* ================= FORM HANDLING ================= */
  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  /* ================= FORM SUBMISSION ================= */
  const handleSubmit = async (e: any) => {
    e.preventDefault();

    const netAmount = Number(formData.CourseFees) - Number(formData.Discount || 0);

    if (netAmount <= 0) {
      toast.error("Invalid payment amount");
      return;
    }

    if (netAmount > pendingAmount) {
      toast.error("Amount exceeds pending fees");
      return;
    }

    if (!formData.studentId || !formData.courseId) {
      toast.error("Please select student and course");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(
        `/api/fees/pay/${formData.studentId}/${formData.courseId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            CourseFees: Number(formData.CourseFees),
            Discount: Number(formData.Discount || 0),
            ModeofPayment: formData.ModeofPayment,
            ChequeNo: formData.ModeofPayment === "Cheque" ? formData.ChequeNo : null,
            RecievedBy: formData.RecievedBy,
            InstallmentNo: Number(formData.InstallmentNo),
            PaymentDate: formData.PaymentDate,
            Remarks: formData.Remarks,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || data.error || "Payment failed");

      toast.success("Fee collected successfully!");
      
      // Reset form
      setFormData({
        studentId: selectedStudent?.StudentId || "",
        courseId: "",
        CourseFees: "",
        Discount: "0",
        ModeofPayment: "Cash",
        ChequeNo: "",
        RecievedBy: "Admin",
        InstallmentNo: "1",
        PaymentDate: new Date().toISOString().split("T")[0],
        Remarks: "",
      });
      
      // Refresh data
      if (selectedStudent) {
        await onStudentSelect(selectedStudent.StudentId);
      }
      
    } catch (err: any) {
      toast.error(err.message || "Payment processing failed");
    } finally {
      setLoading(false);
    }
  };

  /* ================= CALCULATIONS ================= */
  const netAmount = Number(formData.CourseFees || 0) - Number(formData.Discount || 0);
  const summary = getInstallmentSummary();

  // Safely handle payments array
  const paymentsArray = Array.isArray(payments) ? payments : [];
  const recentPayments = paymentsArray.slice(0, 5);

  /* ================= UI RENDER ================= */
  return (
    <div className="max-w-6xl mx-auto space-y-6 p-4">
      {/* HEADER */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">Collect Fee</h1>
            <p className="text-gray-600">
              Record fee payments and generate receipts
            </p>
          </div>
        </div>
        <div className="text-sm text-gray-500">
          {pendingAmount > 0 ? (
            <span className="font-semibold text-orange-600">
              Pending: ₹{pendingAmount.toLocaleString("en-IN")}
            </span>
          ) : (
            <span className="text-green-600">No pending fees</span>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border rounded-xl shadow-sm">
        <div className="p-6 space-y-8">
          
          {/* STUDENT SEARCH & SELECTION SECTION */}
          <div className="space-y-4">
            <h2 className="font-semibold text-lg">1. Select Student</h2>
            
            {/* Search Box */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search by name, registration number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
              />
            </div>

            {/* Student Selection */}
            <select
              required
              value={formData.studentId}
              onChange={(e) => onStudentSelect(e.target.value)}
              className="w-full border px-4 py-3 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
            >
              <option value="">Select a student...</option>
              {filteredStudents.map(s => (
                <option key={s.StudentId} value={s.StudentId}>
                  {s.StudentFirstName || ''} {s.StudentLastName || ''} • {s.RegistrationNumber || 'N/A'}
                </option>
              ))}
            </select>

            {/* Student Details Card */}
            {selectedStudent && (
              <div className="border rounded-xl p-4 bg-gray-50">
                <div className="flex items-start gap-4">
                  <div className="relative">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={selectedStudent.StudentFirstName}
                        className="w-20 h-20 rounded-full border-2 border-white shadow object-cover"
                        onError={(e) => {
                          e.currentTarget.src = '/avatar.png';
                        }}
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full border-2 border-white bg-gray-200 flex items-center justify-center shadow">
                        <User className="w-10 h-10 text-gray-400" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-bold text-lg">
                          {selectedStudent.StudentFirstName || ''} {selectedStudent.StudentLastName || ''}
                        </h3>
                        <p className="text-gray-600">
                          Reg: {selectedStudent.RegistrationNumber || 'N/A'} 
                          
                        </p>
        
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-700">Pending Balance</p>
                        <p className="text-2xl font-bold text-orange-600">
                          ₹{(installmentInfo?.totalPending || pendingAmount || 0).toLocaleString("en-IN")}
                        </p>
                      </div>
                    </div>
                    
                    {/* Course Summary */}
                    {studentCourses.length > 0 && (
                      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                        {studentCourses.map(course => {
                          const coursePayments = paymentsArray.filter(p => p && p.CourseId === course.CourseId);
                          const totalPaid = coursePayments.reduce((sum, p) => sum + ((p.CourseFees || 0) - (p.Discount || 0)), 0);
                          const coursePending = Math.max((course.CourseFees || 0) - totalPaid, 0);
                          
                          return (
                            <div 
                              key={course.CourseId}
                              className={`p-3 rounded-lg border ${coursePending === 0 ? 'bg-green-50 border-green-200' : 'bg-gray-50'}`}
                            >
                              <p className="font-medium">{course.CourseName || 'Unnamed Course'}</p>
                              <p className="text-sm text-gray-600">
                                Total: ₹{(course.CourseFees || 0).toLocaleString("en-IN")}
                              </p>
                              <p className={`text-sm ${coursePending === 0 ? 'text-green-600' : 'text-orange-600'}`}>
                                {coursePending === 0 ? 'Fully Paid' : `Pending: ₹${coursePending.toLocaleString("en-IN")}`}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* COURSE & PAYMENT DETAILS SECTION */}
          {selectedStudent && (
            <div className="space-y-4">
              <h2 className="font-semibold text-lg">2. Payment Details</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Left Column */}
                <div className="space-y-4">
                  {/* Course Selection */}
                  <div>
                    <label className="block text-sm font-medium mb-2">Select Course</label>
                    <select
                      required
                      value={formData.courseId}
                      onChange={(e) => onCourseSelect(e.target.value)}
                      className="w-full border px-4 py-3 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                      disabled={studentCourses.length === 0}
                    >
                      <option value="">{studentCourses.length === 0 ? 'No courses found' : 'Select enrolled course'}</option>
                      {studentCourses.map(c => (
                        <option key={c.CourseId} value={c.CourseId}>
                          {c.CourseName || 'Unnamed Course'} (₹{(c.CourseFees || 0).toLocaleString("en-IN")})
                        </option>
                      ))}
                    </select>
                    {studentCourses.length === 0 && (
                      <p className="text-sm text-red-500 mt-1">Student is not enrolled in any courses</p>
                    )}
                  </div>

                  {/* Amount Details */}
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium mb-2">Amount Paid</label>
                      <input
                        type="number"
                        name="CourseFees"
                        value={formData.CourseFees}
                        onChange={handleChange}
                        placeholder="Enter amount"
                        className="w-full border px-4 py-3 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                        required
                        min="0"
                        step="0.01"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Discount (if any)</label>
                      <input
                        type="number"
                        name="Discount"
                        value={formData.Discount}
                        onChange={handleChange}
                        placeholder="Discount amount"
                        className="w-full border px-4 py-3 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                        min="0"
                        step="0.01"
                      />
                    </div>

                    {/* Payment Mode */}
                    <div>
                      <label className="block text-sm font-medium mb-2">Payment Mode</label>
                      <select
                        name="ModeofPayment"
                        value={formData.ModeofPayment}
                        onChange={handleChange}
                        className="w-full border px-4 py-3 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                      >
                        <option value="Cash">Cash</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Online Payment">Online Payment</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Card">Credit/Debit Card</option>
                        <option value="UPI">UPI</option>
                      </select>
                    </div>

                    {formData.ModeofPayment === "Cheque" && (
                      <div>
                        <label className="block text-sm font-medium mb-2">Cheque Number</label>
                        <input
                          name="ChequeNo"
                          value={formData.ChequeNo}
                          onChange={handleChange}
                          placeholder="Enter cheque number"
                          className="w-full border px-4 py-3 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                          required
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-4">
                  {/* Installment Info */}
                  <div className="bg-gray-50 border rounded-xl p-4">
                    <h3 className="font-semibold mb-3">Installment Details</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Installment Number:</span>
                        <span className="font-bold">{formData.InstallmentNo}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Payment Date:</span>
                        <input
                          type="date"
                          name="PaymentDate"
                          value={formData.PaymentDate}
                          onChange={handleChange}
                          className="border rounded px-2 py-1"
                        />
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Received By:</span>
                        <select
                          name="RecievedBy"
                          value={formData.RecievedBy}
                          onChange={handleChange}
                          className="border rounded px-2 py-1"
                        >
                          <option value="Admin">Admin</option>
                          <option value="Manager">Manager</option>
                          <option value="Reception">Reception</option>
                          <option value="Teacher">Teacher</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Course Summary */}
                  {summary && (
                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                      <h3 className="font-semibold mb-3">Course Summary</h3>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Total Course Fees:</span>
                          <span className="font-bold">₹{summary.totalFees.toLocaleString("en-IN")}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Already Paid:</span>
                          <span className="text-green-600">₹{summary.totalPaid.toLocaleString("en-IN")}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Remaining Balance:</span>
                          <span className="text-orange-600">₹{summary.remaining.toLocaleString("en-IN")}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Installments Paid:</span>
                          <span className="font-bold">{summary.installments}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Payment Summary */}
                  <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                    <h3 className="font-semibold mb-3">Payment Summary</h3>
                    <div className="space-y-2">
                      <div className="flex justify-between text-lg">
                        <span>Net Amount:</span>
                        <span className="font-bold text-green-700">
                          ₹{netAmount.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="pt-3">
                        <label className="block text-sm font-medium mb-2">Remarks (Optional)</label>
                        <textarea
                          name="Remarks"
                          value={formData.Remarks}
                          onChange={handleChange}
                          placeholder="Add any remarks about this payment..."
                          className="w-full border px-4 py-2 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
                          rows={2}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ACTION BUTTONS */}
        <div className="p-6 border-t bg-gray-50 rounded-b-xl">
          <div className="flex justify-between items-center">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  if (selectedStudent) {
                    router.push(`/admin/students/${selectedStudent.StudentId}/fee-history`);
                  }
                }}
                className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                disabled={!selectedStudent}
              >
                View Fee History
              </button>
              
              <button
                type="submit"
                disabled={loading || !selectedStudent || !formData.courseId || pendingAmount === 0}
                className="px-8 py-3 bg-black text-white rounded-lg hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    Processing...
                  </span>
                ) : (
                  "Collect Payment"
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* PAYMENT HISTORY QUICK VIEW */}
      {selectedStudent && recentPayments.length > 0 && (
        <div className="bg-white border rounded-xl p-6">
          <h2 className="font-semibold text-lg mb-4">Recent Payment History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2">Date</th>
                  <th className="text-left py-2">Course</th>
                  <th className="text-left py-2">Amount</th>
                  <th className="text-left py-2">Mode</th>
                  <th className="text-left py-2">Installment</th>
                </tr>
              </thead>
              <tbody>
                {recentPayments.map((payment, index) => {
                  const course = studentCourses.find(c => c.CourseId === payment.CourseId);
                  const paymentAmount = (payment.CourseFees || 0) - (payment.Discount || 0);
const resolvePaymentDate = (p: any): string | null => {
  return (
    p?.ReceivedDate ||
    p?.PaymentDate ||
    p?.paymentDate ||
    p?.createdAt ||
    p?.created_on ||
    null
  );
};

                  const paymentDate = resolvePaymentDate(payment);
                  
                  return (
                    <tr key={index} className="border-b hover:bg-gray-50">
                      <td className="py-2">
  {paymentDate
    ? new Date(paymentDate).toLocaleDateString("en-IN")
    : "—"}
</td>

                      <td className="py-2">
                        {course?.CourseName || payment.CourseId || 'Unknown Course'}
                      </td>
                      <td className="py-2 font-medium">
                        ₹{paymentAmount.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2">
                        <span className="px-2 py-1 bg-gray-100 rounded text-xs">
                          {payment.ModeofPayment || 'N/A'}
                        </span>
                      </td>
                      <td className="py-2">#{payment.InstallmentNo || '1'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {paymentsArray.length > 5 && (
            <div className="mt-4 text-center">
              <button
                onClick={() => router.push(`/admin/students/${selectedStudent.StudentId}/fee-history`)}
                className="text-blue-600 hover:text-blue-800 text-sm font-medium"
              >
                View All {paymentsArray.length} Payments →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}