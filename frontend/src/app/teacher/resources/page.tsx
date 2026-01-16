"use client";

import { useEffect, useState } from "react";
import {
  Upload,
  File,
  Calendar,
  Search,
  Filter,
  Trash2,
  Download,
  Eye,
} from "lucide-react";

interface Resource {
  ResourceId: number;
  CourseId: number;
  CourseName: string;
  ResourceFile: string;
  UploadedOn: string;
  FileSize?: string;
}

interface Course {
  CourseId: number;
  CourseName: string;
}

export default function TeacherResourcesPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadResources = () => {
    setLoading(true);
    fetch("/api/teacher/my/resources")
      .then(res => res.json())
      .then(data => setResources(data.resources || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadResources();
    fetch("/api/teacher/my/courses")
      .then(res => res.json())
      .then(data => setCourses(data.courses || []));
  }, []);

  const uploadResource = async () => {
    if (!courseId || !file) {
      alert("Please select a course and file");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    const res = await fetch(`/api/teacher/upload/resource/${courseId}`, {
      method: "POST",
      body: formData,
    });
    setUploading(false);

    if (!res.ok) {
      alert("Upload failed");
      return;
    }

    alert("Resource uploaded successfully!");
    setFile(null);
    setCourseId("");
    loadResources();
  };

  const deleteResource = async (resourceId: number, courseId: number) => {
    if (!confirm("Are you sure you want to delete this resource?")) return;

    await fetch(`/api/teacher/resource/delete/${courseId}/${resourceId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resourceId, courseId }),
    });

    loadResources();
  };

  const filteredResources = resources.filter(resource =>
    resource.CourseName.toLowerCase().includes(search.toLowerCase()) ||
    resource.ResourceFile.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Course Resources</h1>
          <p className="text-sm text-gray-500 mt-1">
            Upload and manage learning resources for your courses
          </p>
        </div>
        <div className="text-sm text-gray-500">
          {resources.length} total resources
        </div>
      </div>

      {/* Upload Card */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Upload className="h-5 w-5" />
          Upload New Resource
        </h2>
        
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Select Course
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="w-full input-primary"
            >
              <option value="">Choose a course</option>
              {courses.map(c => (
                <option key={c.CourseId} value={c.CourseId}>
                  {c.CourseName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Resource File
            </label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-500 transition-colors">
              <input
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
                id="resource-upload"
              />
              <label htmlFor="resource-upload" className="cursor-pointer">
                <div className="flex flex-col items-center">
                  <Upload className="h-10 w-10 text-gray-400 mb-3" />
                  <p className="text-sm text-gray-600">
                    {file ? file.name : "Click to upload or drag and drop"}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">
                    PDF, DOC, PPT, Images, Videos up to 50MB
                  </p>
                  <div className="mt-3">
                    <span className="px-4 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm">
                      Choose File
                    </span>
                  </div>
                </div>
              </label>
            </div>
          </div>

          <button
            onClick={uploadResource}
            disabled={uploading || !courseId || !file}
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
                Upload Resource
              </>
            )}
          </button>
        </div>
      </div>

      {/* Resources List */}
      <div className="bg-white rounded-xl shadow-sm border overflow-hidden">
        <div className="p-4 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-gray-900">All Resources</h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <input
                type="text"
                placeholder="Search resources..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-4 py-2 border rounded-lg text-sm w-full sm:w-64"
              />
            </div>
            <button className="p-2 border rounded-lg hover:bg-gray-50">
              <Filter size={18} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredResources.length === 0 ? (
          <div className="text-center py-12">
            <File className="h-12 w-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-500">No resources found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Course
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Resource
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Uploaded
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filteredResources.map((r) => (
                  <tr key={r.ResourceId} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{r.CourseName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-blue-50 flex items-center justify-center">
                          <File className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{r.ResourceFile}</div>
                          {r.FileSize && (
                            <div className="text-xs text-gray-500">{r.FileSize}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 text-gray-500">
                        <Calendar className="h-4 w-4" />
                        {new Date(r.UploadedOn).toLocaleDateString()}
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
                          onClick={() => deleteResource(r.ResourceId, r.CourseId)}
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

        {filteredResources.length > 0 && (
          <div className="px-4 py-3 border-t text-sm text-gray-500">
            Showing {filteredResources.length} of {resources.length} resources
          </div>
        )}
      </div>
    </div>
  );
}