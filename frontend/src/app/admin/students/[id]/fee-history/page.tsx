"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, User } from "lucide-react";

type Payment = {
  StudentCourseFeesId: number;
  CourseId: number;
  CourseName?: string;
  CourseFees: number;
  Discount: number;
  ModeofPayment: string;
  InstallmentNo: number;
  ReceivedDate?: string;
  PaymentDate?: string;
};


type CourseSummary = {
  CourseId: number;
  CourseName: string;
  TotalFees: number;
  Paid: number;
  Pending: number;
};

export default function FeeHistoryPage() {
  const router = useRouter();
  const params = useParams();
  const studentId = params?.id as string;

  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState<any>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  /* ================= FETCH DATA ================= */
  useEffect(() => {
    if (!studentId) return;
    fetchAll();
  }, [studentId]);

  const fetchAll = async () => {
    try {
      setLoading(true);

      /* Student */
      const sRes = await fetch(`/api/admin/students`);
      const students = await sRes.json();
      const found = students.find((s: any) => String(s.StudentId) === studentId);
      setStudent(found || null);

      /* Photo */
      fetch(`/api/admin/students/${studentId}/photo`)
        .then(res => res.ok ? res.blob() : null)
        .then(blob => {
          if (blob) setPhotoUrl(URL.createObjectURL(blob));
        });

      /* Payments */
      const pRes = await fetch(`/api/fees/installments/${studentId}`);
      const pData = await pRes.json();

      const list: Payment[] = Array.isArray(pData)
        ? pData
        : Array.isArray(pData?.installments)
        ? pData.installments
        : [];

      setPayments(list);
    } finally {
      setLoading(false);
    }
  };

  /* ================= DERIVED DATA ================= */

  const courseMap: Record<number, CourseSummary> = {};

  payments.forEach(p => {
    const paid = (p.CourseFees || 0) - (p.Discount || 0);
    if (!courseMap[p.CourseId]) {
      courseMap[p.CourseId] = {
        CourseId: p.CourseId,
        CourseName: p.CourseName || `Course #${p.CourseId}`,
        TotalFees: p.CourseFees || 0,
        Paid: 0,
        Pending: 0,
      };
    }
    courseMap[p.CourseId].Paid += paid;
  });

  Object.values(courseMap).forEach(c => {
    c.Pending = Math.max(c.TotalFees - c.Paid, 0);
  });

  const totalPaid = payments.reduce(
    (s, p) => s + ((p.CourseFees || 0) - (p.Discount || 0)),
    0
  );

  /* ================= UI ================= */

  if (loading) {
    return <div className="p-6">Loading fee history...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      {/* Header */}

      <div className="flex items-center gap-3">
        <button
          onClick={() => router.back()}
          className="p-2 rounded hover:bg-gray-100"
        >
          <ArrowLeft />
        </button>
<div className="flex justify-between items-center">
  <h1 className="text-2xl mr-5 font-bold">Fee History</h1>

  <button
    onClick={() =>
      window.open(`/api/fees/receipt/history/${studentId}`, "_blank")
    }
    className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
  >
    Download Full Receipt
  </button>
</div>
      </div>

      {/* Student Card */}
      {student && (
        <div className="flex gap-4 items-center border rounded-xl p-4 bg-gray-50">
          {photoUrl ? (
            <img
              src={photoUrl}
              className="w-20 h-20 rounded-full object-cover"
            />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gray-200 flex items-center justify-center">
              <User />
            </div>
          )}
          <div>
            <p className="text-lg font-semibold">
              {student.StudentFirstName} {student.StudentLastName}
            </p>
            <p className="text-sm text-gray-600">
              Reg No: {student.RegistrationNumber}
            </p>
            <p className="text-sm text-green-700 font-medium">
              Total Paid: ₹{totalPaid.toLocaleString("en-IN")}
            </p>
          </div>
        </div>
      )}

      {/* Course Summary */}
      <div className="grid md:grid-cols-3 gap-4">
        {Object.values(courseMap).map(c => (
          <div
            key={c.CourseId}
            className={`border rounded-lg p-4 ${
              c.Pending === 0 ? "bg-green-50" : "bg-orange-50"
            }`}
          >
            <p className="font-semibold">{c.CourseName}</p>
            <p>Course Fees Monthly: ₹{c.TotalFees.toLocaleString("en-IN")}</p>
            <p className="text-green-700">
              Paid: ₹{c.Paid.toLocaleString("en-IN")}
            </p>
           
          </div>
        ))}
      </div>

      {/* Payment Table */}
      <div className="border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
<thead className="bg-gray-100">
  <tr>
    <th className="p-3 text-left">Date</th>
    <th className="p-3 text-left">Course</th>
    <th className="p-3 text-left">Amount</th>
    <th className="p-3 text-left">Mode</th>
    <th className="p-3 text-left">Installment</th>
    <th className="p-3 text-left">Actions</th>
  </tr>
</thead>

          <tbody>
  {payments.map((p, i) => {
    const date = p.ReceivedDate || p.PaymentDate || null;
    const amount = (p.CourseFees || 0) - (p.Discount || 0);

    return (
      <tr key={i} className="border-t hover:bg-gray-50">
        <td className="p-3">
          {date ? new Date(date).toLocaleDateString("en-IN") : "—"}
        </td>
        <td className="p-3">
          {p.CourseName || `Course #${p.CourseId}`}
        </td>
        <td className="p-3 font-medium">
          ₹{amount.toLocaleString("en-IN")}
        </td>
        <td className="p-3">{p.ModeofPayment}</td>
        <td className="p-3">#{p.InstallmentNo}</td>

        {/* ACTIONS */}
        <td className="p-3">
          <div className="flex gap-2">
            {/* View Receipt */}
            <button
              onClick={() =>
                window.open(
                  `/api/fees/receipt/${p.StudentCourseFeesId}`,
                  "_blank"
                )
              }
              className="px-3 py-1 text-xs rounded bg-blue-600 text-white hover:bg-blue-700"
            >
              View
            </button>

            {/* Download Receipt */}
            <button
              onClick={() => {
                const a = document.createElement("a");
                a.href = `/api/fees/receipt/${p.StudentCourseFeesId}`;
                a.download = `receipt_${p.StudentCourseFeesId}.pdf`;
                a.click();
              }}
              className="px-3 py-1 text-xs rounded bg-green-600 text-white hover:bg-green-700"
            >
              Download
            </button>
          </div>
        </td>
      </tr>
    );
  })}
</tbody>

        </table>
      </div>
    </div>
  );
}
