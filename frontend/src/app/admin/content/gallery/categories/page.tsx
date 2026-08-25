"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { adminCms } from "@/lib/cms";

export default function GalleryCategoriesPage() {
  const [items, setItems] = useState<any[]>([]);
  const [name, setName] = useState("");

  const load = async () => {
    const data = await adminCms("/gallery/categories");
    setItems(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, []);

  const add = async () => {
    if (!name.trim()) return;
    await adminCms("/gallery/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setName("");
    load();
  };

  const rename = async (item: any) => {
    const next = prompt("Rename category", item.Name);
    if (!next) return;
    await adminCms(`/gallery/categories/${item.CategoryId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: next, displayOrder: item.DisplayOrder }),
    });
    load();
  };

  const remove = async (item: any) => {
    if (!confirm(`Delete ${item.Name}?`)) return;
    try {
      await adminCms(`/gallery/categories/${item.CategoryId}`, { method: "DELETE" });
      load();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Gallery categories</h1>
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category"
          className="rounded-lg border px-3 py-2 text-sm"
        />
        <button onClick={add} className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white">
          <Plus size={14} /> Add
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Slug</th>
              <th className="p-3">Items</th>
              <th className="p-3">Order</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.CategoryId} className="border-t">
                <td className="p-3">
                  <button className="font-medium hover:underline" onClick={() => rename(item)}>
                    {item.Name}
                  </button>
                </td>
                <td className="p-3 text-neutral-500">{item.Slug}</td>
                <td className="p-3">{item.ItemCount}</td>
                <td className="p-3">{item.DisplayOrder}</td>
                <td className="p-3">
                  <button className="text-rose-600" onClick={() => remove(item)}>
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
