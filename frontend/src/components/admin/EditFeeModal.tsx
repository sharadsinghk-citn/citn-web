"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";

export default function EditFeeModal({
  payment,
  onClose,
  onUpdated,
}: any) {

  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    CourseFees: payment.CourseFees || 0,
    Discount: payment.Discount || 0,
    ModeofPayment: payment.ModeofPayment || "Cash",
    ChequeNo: payment.ChequeNo || "",
    RecievedBy: payment.RecievedBy || "",
    ReceivedDate: payment.ReceivedDate
      ? payment.ReceivedDate.split("T")[0]
      : "",
  });

  const handleChange = (e: any) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: any) => {
  e.preventDefault();

  try {
    setLoading(true);

    const token = localStorage.getItem("token");

    const payload = {
      ...form,

      CourseFees: Number(form.CourseFees) || 0,
      Discount: Number(form.Discount) || 0,
    };

    const res = await fetch(`/api/fees/${payment.StudentCourseFeesId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) throw new Error(data.message);

    toast.success("Payment updated");

    onUpdated();
    onClose();

  } catch (err: any) {
    toast.error(err.message || "Update failed");
  } finally {
    setLoading(false);
  }
};



  

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">

      <div className="bg-white w-full max-w-lg rounded-xl shadow-xl">

        {/* Header */}
        <div className="p-4 border-b flex justify-between items-center">
          <h3 className="font-semibold text-lg">
            Edit Payment #{payment.StudentCourseFeesId}
          </h3>

          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">

          <div>
            <label className="text-sm font-medium">Amount</label>
            <input
              type="number"
              name="CourseFees"
              value={form.CourseFees}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
              required
            />
          </div>

          <div>
            <label className="text-sm font-medium">Discount</label>
            <input
              type="number"
              name="Discount"
              value={form.Discount}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Payment Mode</label>
            <select
              name="ModeofPayment"
              value={form.ModeofPayment}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
            >
              <option>Cash</option>
              <option>Cheque</option>
              <option>UPI</option>
              <option>Online Payment</option>
              <option>Bank Transfer</option>
              <option>Card</option>
            </select>
          </div>

          {form.ModeofPayment === "Cheque" && (
            <div>
              <label className="text-sm font-medium">Cheque No</label>
              <input
                name="ChequeNo"
                value={form.ChequeNo}
                onChange={handleChange}
                className="w-full border rounded px-3 py-2"
              />
            </div>
          )}

          <div>
            <label className="text-sm font-medium">Received By</label>
            <input
              name="RecievedBy"
              value={form.RecievedBy}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
            />
          </div>
<div>
  <label className="text-sm font-medium">Installment No</label>
  <input
    value={payment.InstallmentNo}
    disabled
    className="w-full border rounded px-3 py-2 bg-gray-100 cursor-not-allowed"
  />
</div>

          

          <div>
            <label className="text-sm font-medium">Date</label>
            <input
              type="date"
              name="ReceivedDate"
              value={form.ReceivedDate}
              onChange={handleChange}
              className="w-full border rounded px-3 py-2"
            />
          </div>

          {/* Buttons */}
          <div className="flex justify-end gap-3 pt-4">

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border rounded"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-black text-white rounded hover:bg-gray-800"
            >
              {loading ? "Saving..." : "Update"}
            </button>

          </div>

        </form>

      </div>
    </div>
  
  );
}

