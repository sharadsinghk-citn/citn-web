"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { adminCms, mediaUrl } from "@/lib/cms";
import { Badge, Field, Modal, TextArea, TextInput } from "@/components/admin/cmsUi";

export default function AdminSocialPage() {
  const [items, setItems] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const data = await adminCms("/social");
    setItems(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, []);

  const save = async () => {
    if (!editing?.Url) return alert("Instagram URL is required");
    setSaving(true);
    try {
      const form = new FormData();
      ["url", "title", "caption", "contentType", "placement", "displayOrder"].forEach((k) => {
        if (editing[k] != null) form.append(k, String(editing[k]));
      });
      form.append("Url", editing.Url);
      form.append("Title", editing.Title || "");
      form.append("Caption", editing.Caption || "");
      form.append("contentType", editing.ContentType || "reel");
      form.append("placement", editing.Placement || "homepage");
      form.append("featured", editing.Featured ? "1" : "0");
      form.append("published", editing.Published === false ? "0" : "1");
      form.append("displayOrder", String(editing.DisplayOrder || 0));
      if (file) form.append("file", file);
      if (editing.SocialId) {
        await adminCms(`/social/${editing.SocialId}`, { method: "PUT", body: form });
      } else {
        await adminCms("/social", { method: "POST", body: form });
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Social media</h1>
          <p className="text-sm text-neutral-500">Instagram posts and reels for the public site</p>
        </div>
        <button
          onClick={() =>
            setEditing({
              Url: "",
              Published: true,
              Featured: false,
              Placement: "homepage",
              ContentType: "reel",
              DisplayOrder: items.length + 1,
            })
          }
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white"
        >
          <Plus size={16} /> Add post
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left">
            <tr>
              <th className="p-3">Thumb</th>
              <th className="p-3">Title</th>
              <th className="p-3">Type</th>
              <th className="p-3">Placement</th>
              <th className="p-3">Published</th>
              <th className="p-3">Order</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.SocialId} className="border-t">
                <td className="p-3">
                  {item.ThumbnailUrl ? (
                    <img src={mediaUrl(item.ThumbnailUrl)} alt="" className="h-12 w-12 rounded object-cover" />
                  ) : (
                    "—"
                  )}
                </td>
                <td className="p-3">
                  <div className="font-medium">{item.Title || "Untitled"}</div>
                  <a href={item.Url} target="_blank" className="text-xs text-orange-700" rel="noreferrer">
                    View on Instagram
                  </a>
                </td>
                <td className="p-3 capitalize">{item.ContentType}</td>
                <td className="p-3">{item.Placement}</td>
                <td className="p-3 space-x-1">
                  <Badge tone={item.Published ? "green" : "gray"}>
                    {item.Published ? "Yes" : "No"}
                  </Badge>
                  {item.Featured ? <Badge tone="orange">Featured</Badge> : null}
                </td>
                <td className="p-3">{item.DisplayOrder ?? 0}</td>
                <td className="p-3">
                  <button className="mr-2" onClick={() => setEditing(item)}>
                    <Pencil size={16} />
                  </button>
                  <button
                    className="text-rose-600"
                    onClick={async () => {
                      if (!confirm("Delete this post?")) return;
                      await adminCms(`/social/${item.SocialId}`, { method: "DELETE" });
                      load();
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

      {editing && (
        <Modal title={editing.SocialId ? "Edit social post" : "Add Instagram post"} onClose={() => setEditing(null)}>
          <div className="grid gap-4">
            <Field label="Instagram URL">
              <TextInput value={editing.Url || ""} onChange={(e) => setEditing({ ...editing, Url: e.target.value })} />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Title">
                <TextInput value={editing.Title || ""} onChange={(e) => setEditing({ ...editing, Title: e.target.value })} />
              </Field>
              <Field label="Type">
                <select
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  value={editing.ContentType || "reel"}
                  onChange={(e) => setEditing({ ...editing, ContentType: e.target.value })}
                >
                  <option value="post">Post</option>
                  <option value="reel">Reel</option>
                  <option value="video">Video</option>
                </select>
              </Field>
              <Field label="Show on">
                <select
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  value={editing.Placement || "homepage"}
                  onChange={(e) => setEditing({ ...editing, Placement: e.target.value })}
                >
                  <option value="homepage">Homepage</option>
                  <option value="about">About page</option>
                  <option value="both">Both</option>
                </select>
              </Field>
              <Field label="Thumbnail">
                <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
              </Field>
            </div>
            <Field label="Caption">
              <TextArea rows={3} value={editing.Caption || ""} onChange={(e) => setEditing({ ...editing, Caption: e.target.value })} />
            </Field>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!editing.Published} onChange={(e) => setEditing({ ...editing, Published: e.target.checked })} />
                Published
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!editing.Featured} onChange={(e) => setEditing({ ...editing, Featured: e.target.checked })} />
                Featured
              </label>
            </div>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={() => setEditing(null)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
            <button onClick={save} disabled={saving} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
