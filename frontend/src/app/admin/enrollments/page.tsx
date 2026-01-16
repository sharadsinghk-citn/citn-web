"use client";

import { useState, useEffect } from "react";
import DataTable from "@/components/admin/DataTable";
import { CheckCircle, XCircle, Clock, Filter } from "lucide-react";

export default function EnrollmentsPage() {
  const [enrollments, setEnrollments] = useState([]);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    fetchEnrollments();
  }, []);

  const fetchEnrollments = async () => {
    try {
      const response = await fetch("/api/enrollments");
      const data = await response.json();
      setEnrollments(data);
    } catch (error) {
      console.error("Error fetching enrollments:", error);
    }
  };

  const updateStatus = async (id: number, status: string) => {
    try {
      await fetch(`/api/enrollments/${id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      fetchEnrollments();
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };

  const filteredEnrollments = enrollments.filter((enrollment: any) => {
    if (filter === "all") return true;
    return enrollment.Status === filter;
  });

  const columns = [
    { header: "ID", accessor: "EnrollmentId" },
    { header: "Name", accessor: "StudentName" },
    { header: "Phone", accessor: "Phone" },
    { header: "Email", accessor: "Email" },
    { header: "Course", accessor: "CourseId" },
    { header: "Message", accessor: "Message" },
    {
      header: "Status",
      accessor: "Status",
      cell: (value: string) => (
        <span
          className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 w-fit ${
            value === "approved"
              ? "bg-green-100 text-green-800"
              : value === "pending"
              ? "bg-yellow-100 text-yellow-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {value === "approved" ? (
            <CheckCircle size={12} />
          ) : value === "pending" ? (
            <Clock size={12} />
          ) : (
            <XCircle size={12} />
          )}
          {value}
        </span>
      ),
    },
    { header: "Date", accessor: "CreatedAt" },
    {
      header: "Actions",
      accessor: "EnrollmentId",
      cell: (value: number, row: any) => (
        <div className="flex gap-2">
          {row.Status === "pending" && (
            <>
              <button
                onClick={() => updateStatus(value, "approved")}
                className="px-3 py-1 text-xs bg-green-100 text-green-800 rounded-lg hover:bg-green-200"
              >
                Approve
              </button>
              <button
                onClick={() => updateStatus(value, "rejected")}
                className="px-3 py-1 text-xs bg-red-100 text-red-800 rounded-lg hover:bg-red-200"
              >
                Reject
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Enrollments</h1>
        <p className="text-gray-600">Manage course enrollment requests</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Enrollments</p>
              <p className="text-2xl font-bold mt-2">{enrollments.length}</p>
            </div>
            <div className="p-3 bg-blue-50 text-blue-700 rounded-lg">
              <Clock size={20} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Pending</p>
              <p className="text-2xl font-bold mt-2">
                {enrollments.filter((e: any) => e.Status === "pending").length}
              </p>
            </div>
            <div className="p-3 bg-yellow-50 text-yellow-700 rounded-lg">
              <Clock size={20} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Approved</p>
              <p className="text-2xl font-bold mt-2">
                {enrollments.filter((e: any) => e.Status === "approved").length}
              </p>
            </div>
            <div className="p-3 bg-green-50 text-green-700 rounded-lg">
              <CheckCircle size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border p-4">
        <div className="flex flex-wrap gap-4">
          <button
            onClick={() => setFilter("all")}
            className={`px-4 py-2 rounded-lg ${
              filter === "all"
                ? "bg-gray-900 text-white"
                : "border hover:bg-gray-50"
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilter("pending")}
            className={`px-4 py-2 rounded-lg ${
              filter === "pending"
                ? "bg-yellow-100 text-yellow-800 border-yellow-200"
                : "border hover:bg-gray-50"
            }`}
          >
            Pending
          </button>
          <button
            onClick={() => setFilter("approved")}
            className={`px-4 py-2 rounded-lg ${
              filter === "approved"
                ? "bg-green-100 text-green-800 border-green-200"
                : "border hover:bg-gray-50"
            }`}
          >
            Approved
          </button>
          <button
            onClick={() => setFilter("rejected")}
            className={`px-4 py-2 rounded-lg ${
              filter === "rejected"
                ? "bg-red-100 text-red-800 border-red-200"
                : "border hover:bg-gray-50"
            }`}
          >
            Rejected
          </button>
        </div>
      </div>

      {/* Enrollments Table */}
      <DataTable
        title="Enrollment Requests"
        columns={columns}
        data={filteredEnrollments}
        searchable={true}
        pagination={true}
        actions={false} 
        pageSize={10}
      />
    </div>
  );
}