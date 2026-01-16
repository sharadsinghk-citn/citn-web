"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  FileText,
  Users,
  BarChart3,
  User,
} from "lucide-react";

const TABS = ["Details", "Resources", "Assignments", "Students", "Analytics"];

export default function CourseDetailPage() {
  const { id } = useParams();
  const router = useRouter();

  const [data, setData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState("Details");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/courses/${id}`)
      .then(res => res.json())
      .then(setData)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p>Loading...</p>;
  if (!data?.course) return <p>Course not found</p>;

  const { course, resources, assignments, students, teacher } = data;

  return (
    <div className="space-y-6">
      {/* 🔙 Back Button */}
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-gray-600 hover:text-black"
      >
        <ArrowLeft size={16} /> Back
      </button>

      {/* Header */}
      <div className="bg-white border rounded-xl p-6">
        <h1 className="text-2xl font-bold">{course.CourseName}</h1>
        <p className="text-gray-600 mt-1">{course.CourseDescription}</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-3 border-b">
        {TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium border-b-2 ${
              activeTab === tab
                ? "border-black text-black"
                : "border-transparent text-gray-500"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* ================= TAB CONTENT ================= */}

      {/* DETAILS */}
      {activeTab === "Details" && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Info */}
          <Card>
            <Info label="Duration" value={course.CourseDuration} />
            <Info label="Fees" value={`₹${course.CourseFees}`} />
            <Info label="On Web" value={course.OnWeb ? "Yes" : "No"} />
            <Info label="Status" value={course.Active ? "Active" : "Inactive"} />
          </Card>

          {/* Poster */}
          {course.CoursePoster && (
            <Card>
              <img
                src={`${process.env.NEXT_PUBLIC_BACKEND_URL}/images/courses/${course.CoursePoster}`}
                className="rounded-lg"
              />
            </Card>
          )}

          {/* Assigned Teacher */}
          <Card>
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <User size={16} /> Assigned Teacher
            </h3>
            {teacher ? (
              <p>{teacher.EmployeeName}</p>
            ) : (
              <p className="text-gray-500">Not assigned</p>
            )}
          </Card>
        </div>
      )}

      {/* RESOURCES */}
      {activeTab === "Resources" && (
        <Card>
          <SectionTitle icon={<BookOpen />} title="Course Resources" />
          {resources?.length ? (
            resources.map((r: any) => (
              <FilePreview
                key={r.ResourceId}
                file={r.ResourceFile}
                folder="course-resources"
              />
            ))
          ) : (
            <Empty text="No resources uploaded" />
          )}
        </Card>
      )}

      {/* ASSIGNMENTS */}
      {activeTab === "Assignments" && (
        <Card>
          <SectionTitle icon={<FileText />} title="Assignments" />
          {assignments?.length ? (
            assignments.map((a: any) => (
              <div key={a.AssignmentId} className="mb-4">
                <FilePreview
                  file={a.AssignmentFile}
                  folder="assignments"
                />
                {/* ⏰ Deadline (future-ready) */}
                <p className="text-xs text-gray-500 mt-1">
                  Deadline: {a.Deadline || "Not set"}
                </p>
              </div>
            ))
          ) : (
            <Empty text="No assignments uploaded" />
          )}
        </Card>
      )}

      {/* STUDENTS */}
      {activeTab === "Students" && (
        <Card>
          <SectionTitle icon={<Users />} title="Enrolled Students" />
          {students?.length ? (
            students.map((s: any) => (
              <div
                key={s.StudentId}
                className="border-b py-2 text-sm"
              >
                {s.StudentFirstName} ({s.RegistrationNumber})
              </div>
            ))
          ) : (
            <Empty text="No students enrolled" />
          )}
        </Card>
      )}

      {/* ANALYTICS */}
      {activeTab === "Analytics" && (
        <Card>
          <SectionTitle icon={<BarChart3 />} title="Course Analytics" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Stat label="Students" value={students?.length || 0} />
            <Stat label="Resources" value={resources?.length || 0} />
            <Stat label="Assignments" value={assignments?.length || 0} />
            <Stat label="Teachers" value={teacher ? 1 : 0} />
          </div>
        </Card>
      )}
    </div>
  );
}

/* ================= COMPONENTS ================= */

function Card({ children }: any) {
  return <div className="bg-white border rounded-xl p-6">{children}</div>;
}

function Info({ label, value }: any) {
  return (
    <div className="mb-2">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="font-medium">{value || "—"}</p>
    </div>
  );
}

function SectionTitle({ icon, title }: any) {
  return (
    <h3 className="flex items-center gap-2 font-semibold mb-4">
      {icon} {title}
    </h3>
  );
}

function Empty({ text }: any) {
  return <p className="text-gray-500 text-sm">{text}</p>;
}

function Stat({ label, value }: any) {
  return (
    <div className="border rounded-lg p-4">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
}

/* 📄 PDF / File Preview */
function FilePreview({
  file,
  folder,
}: {
  file: string;
  folder: string;
}) {
  const url = `${process.env.NEXT_PUBLIC_BACKEND_URL}/uploads/${folder}/${file}`;

  return (
    <div className="border rounded-lg p-3">
      <p className="text-sm mb-2">{file}</p>
      {file.endsWith(".pdf") ? (
        <iframe
          src={url}
          className="w-full h-64 border rounded"
        />
      ) : (
        <a
          href={url}
          target="_blank"
          className="text-blue-600 text-sm"
        >
          Download
        </a>
      )}
    </div>
  );
}
