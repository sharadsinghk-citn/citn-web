"use client";

import { useEffect, useState } from "react";
import { adminCms, mediaUrl } from "@/lib/cms";

export default function MediaLibraryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [type, setType] = useState("all");
  const [q, setQ] = useState("");
  const [uploading, setUploading] = useState(false);

  const load = async () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (type !== "all") params.set("type", type);
    const data = await adminCms(`/media?${params.toString()}`);
    setItems(Array.isArray(data) ? data : []);
  };

  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, []);

  const upload = async (file: File) => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      await adminCms("/media", { method: "POST", body: form });
      await load();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Media library</h1>
          <p className="text-sm text-neutral-500">Shared uploads for gallery, homepage and social</p>
        </div>
        <label className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">
          {uploading ? "Uploading..." : "Upload file"}
          <input
            type="file"
            hidden
            accept="image/*,video/mp4,video/webm"
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          />
        </label>
      </div>
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search media..." className="rounded-lg border px-3 py-2 text-sm" />
        <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border px-3 py-2 text-sm">
          <option value="all">All</option>
          <option value="image">Images</option>
          <option value="video">Videos</option>
        </select>
        <button onClick={load} className="rounded-lg border px-3 py-2 text-sm">Apply</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {items.map((item) => (
          <div key={item.MediaId} className="overflow-hidden rounded-xl border bg-white">
            {item.MediaType === "video" ? (
              <video src={mediaUrl(item.Url)} className="h-36 w-full object-cover" />
            ) : (
              <img src={mediaUrl(item.Url)} alt={item.AltText || ""} className="h-36 w-full object-cover" />
            )}
            <div className="space-y-2 p-3 text-xs">
              <p className="truncate font-medium">{item.OriginalName || item.FileName}</p>
              <button
                className="text-orange-700"
                onClick={() => {
                  navigator.clipboard.writeText(mediaUrl(item.Url));
                  alert("URL copied");
                }}
              >
                Copy URL
              </button>
              <button
                className="ml-3 text-rose-600"
                onClick={async () => {
                  if (!confirm("Delete this file?")) return;
                  try {
                    await adminCms(`/media/${item.MediaId}`, { method: "DELETE" });
                    load();
                  } catch (err: any) {
                    alert(err.message);
                  }
                }}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
