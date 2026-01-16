"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Calendar, Clock, User, CheckCircle, XCircle } from "lucide-react";

interface Attendance {
  AttendanceId: number;
  AttendanceDate: string;
  Checked: boolean;
  CheckInTime: string;
  CheckOutTime: string;
}

export default function AttendanceHistoryPage() {
  const params = useSearchParams();
  const studentId = params.get("studentId");
  const courseId = params.get("courseId");

  const [records, setRecords] = useState<Attendance[]>([]);
  const [editing, setEditing] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [checkIn, setCheckIn] = useState("");
  const [checkOut, setCheckOut] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!studentId || !courseId) return;

    setLoading(true);
    fetch(
      `/api/teacher/attendance/student/${studentId}/course/${courseId}`,
      { cache: "no-store" }
    )
      .then((res) => res.json())
      .then((data) => setRecords(data.records || []))
      .finally(() => setLoading(false));
  }, [studentId, courseId]);

  const startEdit = (r: Attendance) => {
    setEditing(r.AttendanceId);
    setChecked(r.Checked);
    setCheckIn(r.CheckInTime || "");
    setCheckOut(r.CheckOutTime || "");
  };

  const saveEdit = async (attendanceId: number) => {
    const res = await fetch(
      `/api/teacher/attendance/${attendanceId}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checked, checkIn, checkOut }),
      }
    );

    if (!res.ok) {
      alert("Failed to update attendance");
      return;
    }

    alert("Attendance updated successfully!");
    setEditing(null);

    // Refresh data
    const updated = await fetch(
      `/api/teacher/attendance/student/${studentId}/course/${courseId}`
    ).then((r) => r.json());
    setRecords(updated.records || []);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Attendance History</h1>
          <p className="text-sm text-gray-500 mt-1">
            View and manage student attendance records
          </p>
        </div>
        <div className="text-sm text-gray-500">
          {records.filter(r => r.Checked).length} of {records.length} days present
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500">No attendance records found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Check In
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Check Out
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {records.map((r) => (
                  <tr key={r.AttendanceId} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        <span className="font-medium">
                          {new Date(r.AttendanceDate).toLocaleDateString()}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {editing === r.AttendanceId ? (
                        <select
                          value={checked ? "present" : "absent"}
                          onChange={(e) => setChecked(e.target.value === "present")}
                          className="border rounded px-2 py-1 text-sm"
                        >
                          <option value="present">Present</option>
                          <option value="absent">Absent</option>
                        </select>
                      ) : (
                        <div className="flex items-center gap-2">
                          {r.Checked ? (
                            <>
                              <CheckCircle className="h-4 w-4 text-green-500" />
                              <span className="text-green-700">Present</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="h-4 w-4 text-red-500" />
                              <span className="text-red-700">Absent</span>
                            </>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {editing === r.AttendanceId ? (
                        <input
                          type="time"
                          value={checkIn}
                          onChange={(e) => setCheckIn(e.target.value)}
                          className="border rounded px-2 py-1 text-sm"
                        />
                      ) : (
                        <div className="flex items-center gap-2 text-gray-600">
                          <Clock className="h-4 w-4" />
                          {r.CheckInTime || "—"}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {editing === r.AttendanceId ? (
                        <input
                          type="time"
                          value={checkOut}
                          onChange={(e) => setCheckOut(e.target.value)}
                          className="border rounded px-2 py-1 text-sm"
                        />
                      ) : (
                        <div className="flex items-center gap-2 text-gray-600">
                          <Clock className="h-4 w-4" />
                          {r.CheckOutTime || "—"}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {editing === r.AttendanceId ? (
                        <div className="flex gap-2">
                          <button
                            onClick={() => saveEdit(r.AttendanceId)}
                            className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditing(null)}
                            className="px-3 py-1 text-sm border rounded hover:bg-gray-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => startEdit(r)}
                          className="px-3 py-1 text-sm bg-blue-50 text-blue-700 rounded hover:bg-blue-100"
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}