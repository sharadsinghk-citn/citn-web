"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

interface Resource {
  ResourceId: number;
  ResourceFile: string;
  UploadedOn: string;
}

export default function CourseResourcesPage() {
  const params = useParams();
  const courseId = params.courseId as string;

  const [resources, setResources] = useState<Resource[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const loadResources = () => {
    fetch(`/api/teacher/resources/course/${courseId}`, {
      cache: "no-store",
    })
      .then(res => res.json())
      .then(data => setResources(data || []));
  };

  useEffect(() => {
    if (courseId) loadResources();
  }, [courseId]);

  const uploadResource = async () => {
    if (!file) {
      alert("Select a file");
      return;
    }

    const fd = new FormData();
    fd.append("file", file);

    setLoading(true);
    const res = await fetch(
      `/api/teacher/upload/resource/${courseId}`,
      {
        method: "POST",
        body: fd,
      }
    );
    setLoading(false);

    if (!res.ok) {
      alert("Upload failed");
      return;
    }

    alert("Resource uploaded");
    setFile(null);
    loadResources();
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">
        Course Resources
      </h1>

      {/* Upload */}
      <div className="bg-white p-4 rounded-xl shadow mb-6">
        <input
          type="file"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
          className="mb-3"
        />

        <button
          onClick={uploadResource}
          disabled={loading}
          className="px-4 py-2 bg-blue-600 text-white rounded"
        >
          {loading ? "Uploading..." : "Upload Resource"}
        </button>
      </div>

      {/* List */}
      <div className="bg-white rounded-xl shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left">File</th>
              <th className="px-4 py-3">Uploaded On</th>
            </tr>
          </thead>

          <tbody>
            {resources.length === 0 && (
              <tr>
                <td colSpan={2} className="py-6 text-center text-gray-500">
                  No resources uploaded
                </td>
              </tr>
            )}

            {resources.map((r) => (
              <tr key={r.ResourceId} className="border-t">
                <td className="px-4 py-2">{r.ResourceFile}</td>
                <td className="px-4 py-2">
                  {new Date(r.UploadedOn).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
