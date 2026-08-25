"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { adminCms } from "@/lib/cms";

export default function CourseTagsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [name, setName] = useState("");

  const load = async () => {
    const data = await adminCms("/course-tags");
    setItems(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Course tags</h1>
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New tag" className="rounded-lg border px-3 py-2 text-sm" />
        <button
          onClick={async () => {
            if (!name.trim()) return;
            try {
              await adminCms("/course-tags", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name }),
              });
              setName("");
              load();
            } catch (err: any) {
              alert(err.message);
            }
          }}
          className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white"
        >
          <Plus size={14} /> Add
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <span key={item.TagId} className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-3 py-1 text-sm text-orange-800">
            {item.Name}
            <button
              onClick={async () => {
                if (!confirm(`Delete ${item.Name}?`)) return;
                await adminCms(`/course-tags/${item.TagId}`, { method: "DELETE" });
                load();
              }}
            >
              <Trash2 size={14} />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}
