"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Upload, File, Calendar, Trash2, Eye, Download, ArrowLeft } from "lucide-react";

interface Assignment {
  AssignmentId: number;
  CourseId: number;
  AssignmentFile: string;
  UploadedOn: string;
  FileSize?: string;
}

export default function CourseAssignmentsPage() {
  const params = useParams();
  const router = useRouter();
  const courseId = params.courseId as string;

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadAssignments = () => {
    setLoading(true);
    fetch(`/api/teacher/my/assignments/${courseId}`, {
      cache: "no-store",
    })
      .then(res => res.json())
      .then(data => setAssignments(data.assignments || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (courseId) loadAssignments();
  }, [courseId]);

  const uploadAssignment = async () => {
    if (!file) {
      alert("Please select a file");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    const res = await fetch(
      `/api/teacher/upload/assignment/${courseId}`,
      {
        method: "POST",
        body: formData,
      }
    );

    setUploading(false);
    if (!res.ok) {
      alert("Failed to upload assignment");
      return;
    }

    alert("Assignment uploaded successfully!");
    setFile(null);
    loadAssignments();
  };

  const deleteAssignment = async (assignmentId: number) => {
    if (!confirm("Are you sure you want to delete this assignment?")) return;

    const res = await fetch(
      "/api/teacher/assignment/delete",
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignmentId,
          courseId,
        }),
      }
    );

    if (!res.ok) {
      alert("Failed to delete assignment");
      return;
    }

    loadAssignments();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Course Assignments</h1>
            <p className="text-sm text-gray-500">
              Upload and manage assignments for this course
            </p>
          </div>
        </div>
      </div>

      {/* Upload Section */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Upload className="h-5 w-5" />
          Upload New Assignment
        </h2>

        <div className="space-y-4">
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-500 transition-colors">
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
              id="assignment-upload"
            />
            <label htmlFor="assignment-upload" className="cursor-pointer">
              <div className="flex flex-col items-center">
                <File className="h-10 w-10 text-gray-400 mb-3" />
                <p className="text-sm text-gray-600">
                  {file ? file.name : "Click to upload or drag and drop"}
                </p>
                <p className="text-xs text-gray-500 mt-2">
                  PDF, DOC, PPT up to 10MB
                </p>
                <div className="mt-3">
                  <span className="px-4 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm">
                    Choose File
                  </span>
                </div>
              </div>
            </label>
          </div>

          <button
            onClick={uploadAssignment}
            disabled={uploading || !file}
            className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {uploading ? (
              <>
                <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Uploading...
              </>
            ) : (
              <>
                <Upload size={18} />
                Upload Assignment
              </>
            )}
          </button>
        </div>
      </div>

      {/* Assignment List */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="p-4 border-b">
          <h2 className="font-semibold text-gray-900">All Assignments ({assignments.length})</h2>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : assignments.length === 0 ? (
          <div className="text-center py-12">
            <File className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500">No assignments uploaded yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    File
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Uploaded On
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {assignments.map(a => (
                  <tr key={a.AssignmentId} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
                          <File className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{a.AssignmentFile}</div>
                          {a.FileSize && (
                            <div className="text-xs text-gray-500">{a.FileSize}</div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 text-gray-500">
                        <Calendar className="h-4 w-4" />
                        {new Date(a.UploadedOn).toLocaleDateString()}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg">
                          <Eye size={16} />
                        </button>
                        <button className="p-2 text-green-600 hover:bg-green-50 rounded-lg">
                          <Download size={16} />
                        </button>
                        <button
                          onClick={() => deleteAssignment(a.AssignmentId)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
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