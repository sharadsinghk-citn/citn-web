"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { toast } from "react-toastify";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function AddUserModal({ isOpen, onClose, onSuccess }: Props) {
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    UserName: "",
    Password: "",
    UserTypeId: "", // 👈 NOT preselected
    EmployeeId: "",
    StudentId: "",
  });

  if (!isOpen) return null;

  const resetForm = () => {
    setForm({
      UserName: "",
      Password: "",
      UserTypeId: "",
      EmployeeId: "",
      StudentId: "",
    });
  };

  const submit = async () => {
    if (!form.UserName || !form.Password || !form.UserTypeId) {
      toast.warn("Username, Password and Role are required");
      return;
    }

    setLoading(true);

    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        UserName: form.UserName.trim(),
        Password: form.Password,
        UserTypeId: Number(form.UserTypeId),
        EmployeeId: form.UserTypeId === "2" ? form.EmployeeId || null : null,
        StudentId: form.UserTypeId === "3" ? form.StudentId || null : null,
      }),
    });

    const data = await res.json();
    setLoading(false);

    if (!res.ok) {
      toast.error(data.message || "Failed to create user");
      return;
    }

    toast.success("User created successfully");
    resetForm();
    onSuccess();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white w-full max-w-md rounded-lg shadow-lg p-6">
        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold">Add New User</h2>
          <button onClick={() => { resetForm(); onClose(); }}>
            <X />
          </button>
        </div>

        {/* Form */}
        <div className="space-y-4">
          <input
            placeholder="Username *"
            className="w-full border p-2 rounded"
            value={form.UserName}
            onChange={e => setForm({ ...form, UserName: e.target.value })}
          />

          <input
            type="password"
            placeholder="Password *"
            className="w-full border p-2 rounded"
            value={form.Password}
            onChange={e => setForm({ ...form, Password: e.target.value })}
          />

          <select
            className="w-full border p-2 rounded"
            value={form.UserTypeId}
            onChange={e =>
              setForm({
                ...form,
                UserTypeId: e.target.value,
                EmployeeId: "",
                StudentId: "",
              })
            }
          >
            <option value="">Select Role *</option>
            <option value="1">Admin</option>
            <option value="2">Teacher</option>
            <option value="3">Student</option>
          </select>

          {/* Conditional Fields */}
          {form.UserTypeId === "2" && (
            <input
              placeholder="Employee ID (optional)"
              className="w-full border p-2 rounded"
              value={form.EmployeeId}
              onChange={e =>
                setForm({ ...form, EmployeeId: e.target.value })
              }
            />
          )}

          {form.UserTypeId === "3" && (
            <input
              placeholder="Student ID (optional)"
              className="w-full border p-2 rounded"
              value={form.StudentId}
              onChange={e =>
                setForm({ ...form, StudentId: e.target.value })
              }
            />
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={() => { resetForm(); onClose(); }}
            className="px-4 py-2 border rounded"
            disabled={loading}
          >
            Cancel
          </button>

          <button
            onClick={submit}
            disabled={loading || !form.UserTypeId}
            className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
          >
            {loading ? "Saving..." : "Create User"}
          </button>
        </div>
      </div>
    </div>
  );
}
