"use client";

import { useEffect, useState } from "react";
import { X, Upload } from "lucide-react";

export default function EditCourseModal({
  course,
  onClose,
  onSaved,
}: {
  course: any;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const [categories, setCategories] = useState<any[]>([]);
  const [tags, setTags] = useState<any[]>([]);
  const [selectedTags, setSelectedTags] = useState<number[]>([]);

  const [formData, setFormData] = useState({
    CourseName: "",
    CourseFees: "",
    CourseDuration: "",
    CourseDescription: "",
    OnWeb: true,
    Active: true,
    CategoryId: "",
    CourseLevel: "",
    CourseType: "",
    Keywords: "",
    Featured: false,
    DiscountedFee: "",
    Certificate: false,
  });

  /* ================= INIT ================= */
  useEffect(() => {
    if (!course) return;

    setFormData({
      CourseName: course.CourseName || "",
      CourseFees: course.CourseFees || "",
      CourseDuration: course.CourseDuration || "",
      CourseDescription: course.CourseDescription || "",
      OnWeb: course.OnWeb === 1 || course.OnWeb === true,
      Active: course.Active === 1 || course.Active === true,
      CategoryId: course.CategoryId || "",
      CourseLevel: course.CourseLevel || "",
      CourseType: course.CourseType || "",
      Keywords: course.Keywords || "",
      Featured: course.Featured === 1 || course.Featured === true,
      DiscountedFee: course.DiscountedFee || "",
      Certificate: course.Certificate === 1 || course.Certificate === true,
    });

    Promise.all([
      fetch("/api/admin/cms/course-categories").then((r) => r.json()),
      fetch("/api/admin/cms/course-tags").then((r) => r.json()),
      fetch(`/api/admin/cms/courses/${course.CourseId}/meta`).then((r) => r.json()),
    ]).then(([cats, t, meta]) => {
      setCategories(Array.isArray(cats) ? cats : []);
      setTags(Array.isArray(t) ? t : []);
      setSelectedTags(Array.isArray(meta?.tags) ? meta.tags.map((x: any) => x.TagId) : []);
    });

    if (course.CoursePoster) {
      setPreview(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/images/courses/${course.CoursePoster}`
      );
    }
  }, [course]);

  /* ================= HANDLERS ================= */
  const handleChange = (e: any) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handlePosterChange = (file: File | null) => {
    setPosterFile(file);
    if (file) setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async () => {
    setLoading(true);

    const form = new FormData();
    Object.entries(formData).forEach(([k, v]) =>
      form.append(k, v.toString())
    );
    if (posterFile) form.append("poster", posterFile);
    form.append("TagIds", selectedTags.join(","));

    try {
      const res = await fetch(`/api/admin/courses/${course.CourseId}`, {
        method: "PUT",
        body: form,
      });

      if (!res.ok) throw new Error("Update failed");

      onSaved();
      onClose();
    } catch (err) {
      console.error(err);
      alert("Error updating course");
    } finally {
      setLoading(false);
    }
  };

  /* ================= UI ================= */
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-lg md:max-w-2xl rounded-xl shadow-xl flex flex-col max-h-[90vh]">
        
        {/* ===== Header ===== */}
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <h2 className="text-lg font-semibold">Edit Course</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-black">
            <X size={20} />
          </button>
        </div>

        {/* ===== Body ===== */}
        <div className="px-5 py-4 overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            <Input label="Course Name" name="CourseName" value={formData.CourseName} onChange={handleChange} />
            <Input label="Fees (₹)" name="CourseFees" value={formData.CourseFees} onChange={handleChange} />
            <Input label="Duration" name="CourseDuration" value={formData.CourseDuration} onChange={handleChange} />

            {/* STATUS */}
            <Select
              label="Status"
              name="Active"
              value={formData.Active ? "1" : "0"}
              onChange={(e: any) =>
                setFormData({ ...formData, Active: e.target.value === "1" })
              }
              options={[
                { label: "Active", value: "1" },
                { label: "Inactive", value: "0" },
              ]}
            />

            {/* ON WEB */}
            <div className="flex items-center gap-3 mt-2">
              <input
                type="checkbox"
                name="OnWeb"
                checked={formData.OnWeb}
                onChange={handleChange}
                className="rounded"
              />
              <span className="text-sm">Visible on website</span>
            </div>

            {/* POSTER */}
            <div className="md:col-span-2">
              <label className="text-sm font-medium">Course Poster</label>
              <div className="mt-2 border border-dashed rounded-lg p-4 text-center">
                <input
                  type="file"
                  accept="image/*"
                  id="poster-edit"
                  hidden
                  onChange={(e) =>
                    handlePosterChange(e.target.files?.[0] || null)
                  }
                />
                <label
                  htmlFor="poster-edit"
                  className="cursor-pointer flex flex-col items-center"
                >
                  <Upload size={18} className="text-gray-400 mb-1" />
                  <span className="text-xs text-gray-600">
                    Change poster
                  </span>
                </label>

                {preview && (
                  <img
                    src={preview}
                    className="mt-3 mx-auto max-h-36 rounded-lg object-contain"
                  />
                )}
              </div>
            </div>

            {/* DESCRIPTION */}
            <div className="md:col-span-2">
              <label className="text-sm font-medium">Description</label>
              <textarea
                name="CourseDescription"
                rows={3}
                value={formData.CourseDescription}
                onChange={handleChange}
                className="mt-1 w-full border rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* ===== Footer ===== */}
        <div className="flex justify-end gap-3 px-5 py-4 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm border rounded-lg"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className="px-4 py-2 text-sm bg-gray-900 text-white rounded-lg"
          >
            {loading ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= SMALL UI ================= */

function Input({ label, ...props }: any) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-600">{label}</label>
      <input
        {...props}
        className="w-full mt-1 border rounded-lg px-3 py-2 text-sm"
      />
    </div>
  );
}

function Select({ label, options, ...props }: any) {
  return (
    <div>
      <label className="text-xs font-medium text-gray-600">{label}</label>
      <select
        {...props}
        className="w-full mt-1 border rounded-lg px-3 py-2 text-sm"
      >
        {options.map((o: any) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
