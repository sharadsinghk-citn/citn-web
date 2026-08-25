"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Upload } from "lucide-react";

export default function AddCoursePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/cms/course-categories").then((r) => r.json()),
      fetch("/api/admin/cms/course-tags").then((r) => r.json()),
    ]).then(([cats, t]) => {
      setCategories(Array.isArray(cats) ? cats : []);
      setTags(Array.isArray(t) ? t : []);
    });
  }, []);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const form = new FormData();
    Object.entries(formData).forEach(([k, v]) =>
      form.append(k, v.toString())
    );

    if (posterFile) form.append("poster", posterFile);
    form.append("TagIds", selectedTags.join(","));

    try {
      const res = await fetch("/api/admin/courses", {
        method: "POST",
        body: form,
      });

      if (!res.ok) throw new Error("Failed");

      alert("Course added successfully");
      router.push("/admin/courses");
    } catch (err) {
      console.error(err);
      alert("Error adding course");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* HEADER */}
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => router.back()} className="p-2 rounded-lg hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl font-bold">Add New Course</h1>
          <p className="text-gray-600">Create a new course</p>
        </div>
      </div>

      {/* FORM */}
      <form onSubmit={handleSubmit} className="bg-white border rounded-xl p-6">
        <div className="grid md:grid-cols-2 gap-6">
          <Input label="Course Name *" name="CourseName" value={formData.CourseName} onChange={handleChange} required />
          <Input label="Fees (₹)" name="CourseFees" type="number" value={formData.CourseFees} onChange={handleChange} />
          <Input label="Duration (months)" name="CourseDuration" value={formData.CourseDuration} onChange={handleChange} />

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

          <Select
            label="Category"
            name="CategoryId"
            value={formData.CategoryId}
            onChange={handleChange}
            options={[
              { label: "Uncategorized", value: "" },
              ...categories.map((c) => ({ label: c.Name, value: String(c.CategoryId) })),
            ]}
          />
          <Select
            label="Level"
            name="CourseLevel"
            value={formData.CourseLevel}
            onChange={handleChange}
            options={[
              { label: "Any", value: "" },
              { label: "Beginner", value: "Beginner" },
              { label: "Intermediate", value: "Intermediate" },
              { label: "Advanced", value: "Advanced" },
            ]}
          />
          <Select
            label="Course type"
            name="CourseType"
            value={formData.CourseType}
            onChange={handleChange}
            options={[
              { label: "Any", value: "" },
              { label: "Certificate", value: "Certificate" },
              { label: "Diploma", value: "Diploma" },
            ]}
          />
          <Input label="Discounted fee (₹)" name="DiscountedFee" type="number" value={formData.DiscountedFee} onChange={handleChange} />
          <Input label="Keywords" name="Keywords" value={formData.Keywords} onChange={handleChange} />

          <div className="md:col-span-2">
            <label className="text-sm font-medium">Tags</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {tags.map((tag) => {
                const on = selectedTags.includes(tag.TagId);
                return (
                  <button
                    type="button"
                    key={tag.TagId}
                    onClick={() =>
                      setSelectedTags((prev) =>
                        on ? prev.filter((id) => id !== tag.TagId) : [...prev, tag.TagId]
                      )
                    }
                    className={`rounded-full px-3 py-1 text-xs ${
                      on ? "bg-orange-500 text-white" : "bg-neutral-100 text-neutral-700"
                    }`}
                  >
                    {tag.Name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ON WEB */}
          <div>
            <label className="text-sm font-medium">Show on Website</label>
            <input
              type="checkbox"
              name="OnWeb"
              checked={formData.OnWeb}
              onChange={handleChange}
              className="ml-2"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Featured</label>
            <input
              type="checkbox"
              name="Featured"
              checked={formData.Featured}
              onChange={handleChange}
              className="ml-2"
            />
          </div>
          <div>
            <label className="text-sm font-medium">Certificate</label>
            <input
              type="checkbox"
              name="Certificate"
              checked={formData.Certificate}
              onChange={handleChange}
              className="ml-2"
            />
          </div>

          {/* POSTER */}
          <div className="md:col-span-2">
            <label className="text-sm font-medium">Course Poster</label>
            <div className="border-dashed border rounded-lg p-6 text-center">
              <input
                type="file"
                hidden
                id="poster"
                accept="image/*"
                onChange={(e) =>
                  handlePosterChange(e.target.files?.[0] || null)
                }
              />
              <label htmlFor="poster" className="cursor-pointer">
                <Upload className="mx-auto mb-2 text-gray-400" />
                <p className="text-sm text-gray-600">Upload Poster</p>
              </label>

              {preview && (
                <img
                  src={preview}
                  className="mt-4 max-h-48 mx-auto rounded-lg"
                />
              )}
            </div>
          </div>

          {/* DESCRIPTION */}
          <div className="md:col-span-2">
            <label className="text-sm font-medium">Description</label>
            <textarea
              name="CourseDescription"
              rows={4}
              value={formData.CourseDescription}
              onChange={handleChange}
              className="w-full border rounded-lg px-4 py-2 mt-1"
            />
          </div>
        </div>

        {/* ACTIONS */}
        <div className="flex justify-end gap-3 mt-6 border-t pt-6">
          <button type="button" onClick={() => router.back()} className="px-4 py-2 border rounded-lg">
            Cancel
          </button>
          <button disabled={loading} className="px-4 py-2 bg-gray-900 text-white rounded-lg">
            {loading ? "Saving..." : "Save Course"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ================= UI HELPERS ================= */

function Input({ label, ...props }: any) {
  return (
    <div>
      <label className="text-sm font-medium">{label}</label>
      <input {...props} className="w-full border rounded-lg px-4 py-2 mt-1" />
    </div>
  );
}

function Select({ label, options, ...props }: any) {
  return (
    <div>
      <label className="text-sm font-medium">{label}</label>
      <select {...props} className="w-full border rounded-lg px-4 py-2 mt-1">
        {options.map((o: any) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
