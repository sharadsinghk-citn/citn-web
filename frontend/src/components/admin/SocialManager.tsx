"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Youtube, Instagram } from "lucide-react";
import { adminCms, mediaUrl } from "@/lib/cms";
import { Badge, Field, Modal, TextArea, TextInput } from "@/components/admin/cmsUi";

type PlatformConfig = {
  platform: "Instagram" | "YouTube";
  heading: string;
  description: string;
  addLabel: string;
  modalTitle: string;
  urlLabel: string;
  urlPlaceholder: string;
  urlRequired: string;
  invalidUrl: string;
  typeOptions: { value: string; label: string }[];
  defaultType: string;
  profileUrl: string;
  profileLabel: string;
  urlPattern: RegExp;
  icon: "youtube" | "instagram";
};

export const INSTAGRAM_CONFIG: PlatformConfig = {
  platform: "Instagram",
  heading: "Social media",
  description: "Instagram posts and reels for the public site",
  addLabel: "Add post",
  modalTitle: "Instagram post",
  urlLabel: "Instagram URL",
  urlPlaceholder: "https://www.instagram.com/p/... or /reel/...",
  urlRequired: "Instagram URL is required",
  invalidUrl: "Enter a valid Instagram post or reel URL",
  typeOptions: [
    { value: "post", label: "Post" },
    { value: "reel", label: "Reel" },
    { value: "video", label: "Video" },
  ],
  defaultType: "reel",
  profileUrl: "https://www.instagram.com/citninstitute",
  profileLabel: "@citninstitute",
  urlPattern: /(?:instagram\.com|instagr\.am)\/(p|reel|reels|tv)\//i,
  icon: "instagram",
};

export const YOUTUBE_CONFIG: PlatformConfig = {
  platform: "YouTube",
  heading: "YouTube videos",
  description: "Videos from the institution's YouTube channel",
  addLabel: "Add video",
  modalTitle: "YouTube video",
  urlLabel: "YouTube URL",
  urlPlaceholder: "https://www.youtube.com/watch?v=... or youtu.be/...",
  urlRequired: "YouTube URL is required",
  invalidUrl: "Enter a valid YouTube video URL",
  typeOptions: [
    { value: "video", label: "Video" },
    { value: "shorts", label: "Shorts" },
    { value: "live", label: "Live" },
  ],
  defaultType: "video",
  profileUrl: "https://www.youtube.com/@citninstitute",
  profileLabel: "@citninstitute",
  urlPattern: /(?:youtube\.com\/(watch|shorts|live|embed)|youtu\.be\/)/i,
  icon: "youtube",
};

function PlatformIcon({ icon, size = 28 }: { icon: "youtube" | "instagram"; size?: number }) {
  return icon === "youtube" ? <Youtube size={size} /> : <Instagram size={size} />;
}

export default function SocialManager({ config }: { config: PlatformConfig }) {
  const [items, setItems] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const data = await adminCms(`/social?platform=${config.platform}`);
    setItems(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    load().catch((e) => alert(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const blank = () => ({
    Platform: config.platform,
    Url: "",
    Published: true,
    Featured: false,
    Placement: "homepage",
    ContentType: config.defaultType,
    DisplayOrder: items.length + 1,
  });

  const save = async () => {
    const url = String(editing?.Url || "").trim();
    if (!url) return alert(config.urlRequired);
    if (!config.urlPattern.test(url)) return alert(config.invalidUrl);
    setSaving(true);
    try {
      const form = new FormData();
      form.append("platform", config.platform);
      form.append("url", url);
      form.append("title", editing.Title || "");
      form.append("caption", editing.Caption || "");
      form.append("contentType", editing.ContentType || config.defaultType);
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
          <h1 className="text-2xl font-bold">{config.heading}</h1>
          <p className="text-sm text-neutral-500">{config.description}</p>
        </div>
        <button
          onClick={() => setEditing(blank())}
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white"
        >
          <Plus size={16} /> {config.addLabel}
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
            {items.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-neutral-400">
                  No {config.platform.toLowerCase()} items yet — click “{config.addLabel}” to add one.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.SocialId} className="border-t">
                  <td className="p-3">
                    {item.ThumbnailUrl ? (
                      <img
                        src={mediaUrl(item.ThumbnailUrl)}
                        alt=""
                        className="h-12 w-16 rounded object-cover"
                      />
                    ) : (
                      <span className="inline-flex h-12 w-16 items-center justify-center rounded bg-neutral-100 text-neutral-400">
                        <PlatformIcon icon={config.icon} size={18} />
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <div className="font-medium">{item.Title || "Untitled"}</div>
                    <a
                      href={item.Url}
                      target="_blank"
                      className="text-xs text-orange-700"
                      rel="noreferrer"
                    >
                      {config.platform === "YouTube" ? "Watch on YouTube" : "View on Instagram"}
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
                        if (!confirm(`Delete this ${config.platform.toLowerCase()} item?`)) return;
                        await adminCms(`/social/${item.SocialId}`, { method: "DELETE" });
                        load();
                      }}
                    >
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
        <Modal
          title={editing.SocialId ? `Edit ${config.modalTitle}` : `Add ${config.modalTitle}`}
          onClose={() => setEditing(null)}
        >
          <div className="grid gap-4">
            <Field label={config.urlLabel}>
              <TextInput
                value={editing.Url || ""}
                placeholder={config.urlPlaceholder}
                onChange={(e) => setEditing({ ...editing, Url: e.target.value })}
              />
            </Field>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Title">
                <TextInput
                  value={editing.Title || ""}
                  onChange={(e) => setEditing({ ...editing, Title: e.target.value })}
                />
              </Field>
              <Field label="Type">
                <select
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  value={editing.ContentType || config.defaultType}
                  onChange={(e) => setEditing({ ...editing, ContentType: e.target.value })}
                >
                  {config.typeOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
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
              <Field
                label={
                  config.platform === "YouTube"
                    ? "Custom thumbnail (optional)"
                    : "Thumbnail"
                }
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </Field>
            </div>
            <Field label="Caption">
              <TextArea
                rows={3}
                value={editing.Caption || ""}
                onChange={(e) => setEditing({ ...editing, Caption: e.target.value })}
              />
            </Field>
            <div className="flex gap-6">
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
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button
              onClick={() => setEditing(null)}
              className="rounded-lg border px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
