"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { adminCms } from "@/lib/cms";

export default function CourseCategoriesPage() {
  const [items, setItems] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("");

  const load = async () => {
    const data = await adminCms("/course-categories");
    setItems(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, []);

  const add = async () => {
    if (!name.trim()) return;
    await adminCms("/course-categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, parentId: parentId || null }),
    });
    setName("");
    setParentId("");
    load();
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Course categories</h1>
      <div className="flex flex-wrap gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category" className="rounded-lg border px-3 py-2 text-sm" />
        <select value={parentId} onChange={(e) => setParentId(e.target.value)} className="rounded-lg border px-3 py-2 text-sm">
          <option value="">No parent</option>
          {items.filter((i) => !i.ParentId).map((i) => (
            <option key={i.CategoryId} value={i.CategoryId}>{i.Name}</option>
          ))}
        </select>
        <button onClick={add} className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white">
          <Plus size={14} /> Add
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Parent</th>
              <th className="p-3">Courses</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.CategoryId} className="border-t">
                <td className="p-3 font-medium">{item.Name}</td>
                <td className="p-3">{item.ParentName || "—"}</td>
                <td className="p-3">{item.CourseCount}</td>
                <td className="p-3">
                  <button
                    className="text-rose-600"
                    onClick={async () => {
                      if (!confirm("Delete category?")) return;
                      try {
                        await adminCms(`/course-categories/${item.CategoryId}`, { method: "DELETE" });
                        load();
                      } catch (err: any) {
                        alert(err.message);
                      }
                    }}
                  >
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
