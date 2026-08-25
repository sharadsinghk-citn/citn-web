"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { adminCms, mediaUrl } from "@/lib/cms";
import { Badge, Field, Modal, TextArea, TextInput } from "@/components/admin/cmsUi";

type Item = {
  GalleryId: number;
  Title: string;
  Description?: string;
  CategoryId?: number;
  CategoryName?: string;
  ImageUrl?: string;
  AltText?: string;
  EventDate?: string;
  Featured: boolean;
  Published: boolean;
  DisplayOrder: number;
};

export default function AdminGalleryPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Item> | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [list, cats] = await Promise.all([
        adminCms(`/gallery${q ? `?q=${encodeURIComponent(q)}` : ""}`),
        adminCms("/gallery/categories"),
      ]);
      setItems(Array.isArray(list) ? list : []);
      setCategories(Array.isArray(cats) ? cats : []);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (!editing?.Title) return alert("Title is required");
    setSaving(true);
    try {
      const form = new FormData();
      form.append("title", editing.Title || "");
      form.append("description", editing.Description || "");
      form.append("categoryId", String(editing.CategoryId || ""));
      form.append("altText", editing.AltText || "");
      form.append("eventDate", editing.EventDate ? String(editing.EventDate).slice(0, 10) : "");
      form.append("featured", editing.Featured ? "1" : "0");
      form.append("published", editing.Published === false ? "0" : "1");
      form.append("displayOrder", String(editing.DisplayOrder || 0));
      if (file) form.append("file", file);
      if (editing.GalleryId) {
        await adminCms(`/gallery/${editing.GalleryId}`, { method: "PUT", body: form });
      } else {
        await adminCms("/gallery", { method: "POST", body: form });
      }
      setEditing(null);
      setFile(null);
      await load();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: Item) => {
    if (!confirm(`Delete "${item.Title}"?`)) return;
    await adminCms(`/gallery/${item.GalleryId}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Gallery</h1>
          <p className="text-sm text-neutral-500">Upload and publish campus photos</p>
        </div>
        <button
          onClick={() =>
            setEditing({ Title: "", Published: true, Featured: false, DisplayOrder: items.length + 1 })
          }
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white"
        >
          <Plus size={16} /> Add image
        </button>
      </div>

      <div className="flex gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search gallery..."
          className="w-full max-w-sm rounded-lg border px-3 py-2 text-sm"
        />
        <button onClick={load} className="rounded-lg border px-4 py-2 text-sm">
          Search
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left">
            <tr>
              <th className="p-3">Image</th>
              <th className="p-3">Title</th>
              <th className="p-3">Category</th>
              <th className="p-3">Status</th>
              <th className="p-3">Order</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="p-6 text-neutral-500" colSpan={6}>
                  Loading...
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td className="p-6 text-neutral-500" colSpan={6}>
                  No gallery items yet.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.GalleryId} className="border-t">
                  <td className="p-3">
                    {item.ImageUrl ? (
                      <img src={mediaUrl(item.ImageUrl)} alt="" className="h-12 w-16 rounded object-cover" />
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3 font-medium">{item.Title}</td>
                  <td className="p-3">{item.CategoryName || "—"}</td>
                  <td className="p-3 space-x-1">
                    <Badge tone={item.Published ? "green" : "gray"}>
                      {item.Published ? "Published" : "Hidden"}
                    </Badge>
                    {item.Featured ? <Badge tone="orange">Featured</Badge> : null}
                  </td>
                  <td className="p-3">{item.DisplayOrder}</td>
                  <td className="p-3">
                    <button className="mr-2 text-neutral-600" onClick={() => setEditing(item)}>
                      <Pencil size={16} />
                    </button>
                    <button className="text-rose-600" onClick={() => remove(item)}>
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal title={editing.GalleryId ? "Edit gallery item" : "Add gallery item"} onClose={() => setEditing(null)}>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Title">
              <TextInput value={editing.Title || ""} onChange={(e) => setEditing({ ...editing, Title: e.target.value })} />
            </Field>
            <Field label="Category">
              <select
                className="w-full rounded-lg border px-3 py-2 text-sm"
                value={editing.CategoryId || ""}
                onChange={(e) => setEditing({ ...editing, CategoryId: Number(e.target.value) || undefined })}
              >
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.CategoryId} value={c.CategoryId}>
                    {c.Name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Alt text">
              <TextInput value={editing.AltText || ""} onChange={(e) => setEditing({ ...editing, AltText: e.target.value })} />
            </Field>
            <Field label="Date">
              <TextInput
                type="date"
                value={editing.EventDate ? String(editing.EventDate).slice(0, 10) : ""}
                onChange={(e) => setEditing({ ...editing, EventDate: e.target.value })}
              />
            </Field>
            <div className="md:col-span-2">
              <Field label="Description">
                <TextArea rows={3} value={editing.Description || ""} onChange={(e) => setEditing({ ...editing, Description: e.target.value })} />
              </Field>
            </div>
            <Field label="Image">
              <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </Field>
            <Field label="Display order">
              <TextInput
                type="number"
                value={editing.DisplayOrder || 0}
                onChange={(e) => setEditing({ ...editing, DisplayOrder: Number(e.target.value) })}
              />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!!editing.Published}
                onChange={(e) => setEditing({ ...editing, Published: e.target.checked })}
              />
              Published
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!!editing.Featured}
                onChange={(e) => setEditing({ ...editing, Featured: e.target.checked })}
              />
              Featured
            </label>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={() => setEditing(null)} className="rounded-lg border px-4 py-2 text-sm">
              Cancel
            </button>
            <button onClick={save} disabled={saving} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
