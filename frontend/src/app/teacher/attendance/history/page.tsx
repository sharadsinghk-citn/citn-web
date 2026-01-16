"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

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

  useEffect(() => {
    if (!studentId || !courseId) return;

    fetch(
      `/api/teacher/attendance/student/${studentId}/course/${courseId}`,
      { cache: "no-store" }
    )
      .then((res) => res.json())
      .then((data) => setRecords(data.records || []));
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

    alert("Attendance updated");
    setEditing(null);

    // Refresh
    const updated = await fetch(
      `/api/teacher/attendance/student/${studentId}/course/${courseId}`
    ).then((r) => r.json());

    setRecords(updated.records || []);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Attendance History</h1>

      <div className="bg-white border rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">Date</th>
              <th className="px-4 py-3">Present</th>
              <th className="px-4 py-3">Check In</th>
              <th className="px-4 py-3">Check Out</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>

          <tbody>
            {records.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center py-6 text-gray-500">
                  No attendance records
                </td>
              </tr>
            )}

            {records.map((r) => (
              <tr key={r.AttendanceId} className="border-t">
                <td className="px-4 py-2">
                  {new Date(r.AttendanceDate).toLocaleDateString()}
                </td>

                <td className="px-4 py-2 text-center">
                  {editing === r.AttendanceId ? (
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setChecked(e.target.checked)}
                    />
                  ) : (
                    r.Checked ? "✔️" : "❌"
                  )}
                </td>

                <td className="px-4 py-2">
                  {editing === r.AttendanceId ? (
                    <input
                      type="time"
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="border rounded px-2"
                    />
                  ) : (
                    r.CheckInTime || "-"
                  )}
                </td>

                <td className="px-4 py-2">
                  {editing === r.AttendanceId ? (
                    <input
                      type="time"
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="border rounded px-2"
                    />
                  ) : (
                    r.CheckOutTime || "-"
                  )}
                </td>

                <td className="px-4 py-2">
                  {editing === r.AttendanceId ? (
                    <button
                      onClick={() => saveEdit(r.AttendanceId)}
                      className="text-green-600 text-sm"
                    >
                      Save
                    </button>
                  ) : (
                    <button
                      onClick={() => startEdit(r)}
                      className="text-blue-600 text-sm"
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
    </div>
  );
}
