"use client";

// Media picker for dynamic sections — reuses the EXISTING CmsMedia
// library (GET/POST /api/admin/cms/media). No new upload architecture.

import { useCallback, useEffect, useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import imageCompression from "browser-image-compression";
import { adminCms, mediaUrl } from "@/lib/cms";

// Keep section images lightweight before they hit the existing upload API.
async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    return await imageCompression(file, {
      maxSizeMB: 0.6,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
    });
  } catch {
    return file; // compression is best-effort
  }
}

type MediaItem = {
  MediaId: number;
  FileName?: string;
  OriginalName?: string;
  MediaType?: string;
  Url: string;
};

export default function SectionMediaPicker({
  title = "Choose an image",
  onClose,
  onSelect,
}: {
  title?: string;
  onClose: () => void;
  onSelect: (url: string) => void;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: "image" });
      if (q) params.set("q", q);
      const data = await adminCms(`/media?${params.toString()}`);
      setItems(Array.isArray(data) ? data.filter((m: MediaItem) => m.MediaType === "image") : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load media");
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    load();
  }, [load]);

  const upload = async (rawFile: File) => {
    setUploading(true);
    setError("");
    try {
      const file = await compressImage(rawFile);
      const form = new FormData();
      form.append("file", file);
      await adminCms("/media", { method: "POST", body: form });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/40 p-4">
      <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} className="text-neutral-400 hover:text-black" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-b px-5 py-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search media…"
            className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            <Upload size={14} /> {uploading ? "Uploading…" : "Upload image"}
          </button>
          <input
            ref={fileRef}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) upload(file);
              e.target.value = "";
            }}
          />
        </div>
        {error ? <p className="px-5 pt-3 text-sm text-rose-600">{error}</p> : null}
        <div className="grid flex-1 grid-cols-2 gap-3 overflow-y-auto p-5 sm:grid-cols-3 md:grid-cols-4">
          {loading ? (
            <p className="col-span-full py-8 text-center text-sm text-neutral-400">Loading…</p>
          ) : items.length === 0 ? (
            <p className="col-span-full py-8 text-center text-sm text-neutral-400">
              No images yet — upload one above.
            </p>
          ) : (
            items.map((item) => (
              <button
                key={item.MediaId}
                onClick={() => onSelect(item.Url)}
                className="group overflow-hidden rounded-lg border text-left transition hover:border-orange-400"
              >
                <img
                  src={mediaUrl(item.Url)}
                  alt={item.OriginalName || item.FileName || ""}
                  className="h-24 w-full object-cover"
                />
                <p className="truncate px-2 py-1.5 text-xs text-neutral-500">
                  {item.OriginalName || item.FileName}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
