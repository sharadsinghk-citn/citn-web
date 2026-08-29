"use client";

// Admin list for Dynamic Page Sections.
// | Name | Page | Position | Type | Status | Schedule | Actions |
// with search/filter by page, status and type, and up/down reordering
// within each (page, anchor, placement) group.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  Loader2,
  Pencil,
  Plus,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from "lucide-react";
import { adminCms } from "@/lib/cms";
import {
  PAGE_SECTIONS_REGISTRY,
  SECTION_TYPES,
  pageLabel,
  positionLabel,
} from "@/lib/pageSections";
import { Badge } from "@/components/admin/cmsUi";
import ConfirmationModal from "@/components/admin/ConfirmationModal";

type Row = {
  SectionId: number;
  Name: string;
  PageKey: string;
  SectionType: string;
  AnchorKey: string;
  Placement: string;
  SortOrder: number;
  Title?: string | null;
  Status: string;
  LiveStatus?: string | null;
  PublishFrom?: string | null;
  PublishUntil?: string | null;
};

function fmtDate(value?: string | null) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

const LIVE_TONE: Record<string, "green" | "gray" | "blue" | "red" | "orange"> = {
  live: "green",
  draft: "gray",
  scheduled: "blue",
  expired: "red",
  archived: "gray",
};

export default function PageSectionsManager() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [page, setPage] = useState("all");
  const [status, setStatus] = useState("all");
  const [type, setType] = useState("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (page !== "all") params.set("page", page);
      if (status !== "all") params.set("status", status);
      if (type !== "all") params.set("type", type);
      if (q) params.set("q", q);
      const data = await adminCms(`/page-sections?${params.toString()}`);
      setRows(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sections");
    } finally {
      setLoading(false);
    }
  }, [page, status, type, q]);

  useEffect(() => {
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  // rows the backend returns are ordered by (page, anchor, placement, sortOrder)
  const groupKey = (r: Row) => `${r.PageKey}|${r.AnchorKey}|${r.Placement}`;
  const groups = useMemo(() => {
    const map = new Map<string, Row[]>();
    rows.forEach((r) => {
      const list = map.get(groupKey(r)) || [];
      list.push(r);
      map.set(groupKey(r), list);
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  const move = async (row: Row, dir: -1 | 1) => {
    const group = groups.get(groupKey(row)) || [];
    const index = group.findIndex((r) => r.SectionId === row.SectionId);
    const target = index + dir;
    if (index < 0 || target < 0 || target >= group.length) return;
    const next = [...group];
    [next[index], next[target]] = [next[target], next[index]];
    setBusyId(row.SectionId);
    try {
      await adminCms("/page-sections/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: next.map((r) => r.SectionId) }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusyId(null);
    }
  };

  const togglePublish = async (row: Row) => {
    setBusyId(row.SectionId);
    try {
      await adminCms(`/page-sections/${row.SectionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: row.Status === "published" ? "draft" : "published" }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusyId(null);
    }
  };

  const duplicate = async (row: Row) => {
    setBusyId(row.SectionId);
    try {
      await adminCms(`/page-sections/${row.SectionId}/duplicate`, { method: "POST" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusyId(deleting.SectionId);
    try {
      await adminCms(`/page-sections/${deleting.SectionId}`, { method: "DELETE" });
      setDeleting(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Page sections</h1>
          <p className="text-sm text-neutral-500">
            Create promotional banners, events, campaigns and cards — and place them on any
            public page without touching code.
          </p>
        </div>
        <button
          onClick={() => router.push("/admin/content/sections/new")}
          className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white"
        >
          <Plus size={16} /> Add section
        </button>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name or title…"
          className="rounded-lg border px-3 py-2 text-sm"
        />
        <select value={page} onChange={(e) => setPage(e.target.value)} className="rounded-lg border px-3 py-2 text-sm">
          <option value="all">All pages</option>
          {PAGE_SECTIONS_REGISTRY.map((p) => (
            <option key={p.key} value={p.key}>{p.label}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-lg border px-3 py-2 text-sm">
          <option value="all">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-lg border px-3 py-2 text-sm">
          <option value="all">All types</option>
          {SECTION_TYPES.map((t) => (
            <option key={t.key} value={t.key}>{t.label}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-left">
            <tr>
              <th className="p-3">Name</th>
              <th className="p-3">Page</th>
              <th className="p-3">Position</th>
              <th className="p-3">Type</th>
              <th className="p-3">Status</th>
              <th className="p-3">Schedule</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-neutral-400">Loading…</td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-neutral-400">
                  No sections yet — click “Add section” to create the first one.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const group = groups.get(groupKey(row)) || [];
                const index = group.findIndex((r) => r.SectionId === row.SectionId);
                const canUp = index > 0;
                const canDown = index >= 0 && index < group.length - 1;
                const from = fmtDate(row.PublishFrom);
                const until = fmtDate(row.PublishUntil);
                return (
                  <tr key={row.SectionId} className="border-t align-middle hover:bg-stone-50/60">
                    <td className="p-3">
                      <p className="font-medium text-ink">{row.Name}</p>
                      {row.Title ? <p className="text-xs text-neutral-400">{row.Title}</p> : null}
                    </td>
                    <td className="p-3">{pageLabel(row.PageKey)}</td>
                    <td className="p-3">{positionLabel(row.PageKey, row.Placement, row.AnchorKey)}</td>
                    <td className="p-3">
                      {SECTION_TYPES.find((t) => t.key === row.SectionType)?.label ?? row.SectionType}
                    </td>
                    <td className="p-3">
                      <Badge tone={LIVE_TONE[row.LiveStatus || row.Status] || "gray"}>
                        {row.LiveStatus || row.Status}
                      </Badge>
                    </td>
                    <td className="p-3 text-xs text-neutral-500">
                      {from || until ? `${from ?? "…"} → ${until ?? "…"}` : "—"}
                    </td>
                    <td className="p-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => move(row, -1)}
                          disabled={!canUp || busyId === row.SectionId}
                          className="rounded p-1.5 text-stone-500 hover:bg-stone-100 disabled:opacity-25"
                          title="Move up"
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          onClick={() => move(row, 1)}
                          disabled={!canDown || busyId === row.SectionId}
                          className="rounded p-1.5 text-stone-500 hover:bg-stone-100 disabled:opacity-25"
                          title="Move down"
                        >
                          <ArrowDown size={15} />
                        </button>
                        <Link
                          href={`/admin/content/sections/preview/${row.SectionId}`}
                          className="rounded p-1.5 text-stone-500 hover:bg-stone-100"
                          title="Preview"
                        >
                          <Eye size={15} />
                        </Link>
                        <Link
                          href={`/admin/content/sections/${row.SectionId}`}
                          className="rounded p-1.5 text-stone-500 hover:bg-stone-100"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </Link>
                        <button
                          onClick={() => togglePublish(row)}
                          disabled={busyId === row.SectionId}
                          className={`rounded p-1.5 hover:bg-stone-100 disabled:opacity-40 ${
                            row.Status === "published" ? "text-emerald-600" : "text-stone-400"
                          }`}
                          title={row.Status === "published" ? "Unpublish" : "Publish"}
                        >
                          {row.Status === "published" ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                        </button>
                        <button
                          onClick={() => duplicate(row)}
                          disabled={busyId === row.SectionId}
                          className="rounded p-1.5 text-stone-500 hover:bg-stone-100 disabled:opacity-40"
                          title="Duplicate"
                        >
                          {busyId === row.SectionId ? <Loader2 size={15} className="animate-spin" /> : <Copy size={15} />}
                        </button>
                        <button
                          onClick={() => setDeleting(row)}
                          disabled={busyId === row.SectionId}
                          className="rounded p-1.5 text-rose-500 hover:bg-rose-50 disabled:opacity-40"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {deleting ? (
        <ConfirmationModal
          isOpen
          onClose={() => setDeleting(null)}
          onConfirm={confirmDelete}
          title="Delete section?"
          message={`“${deleting.Name}” will be removed from the public page immediately. The record is archived in the database.`}
          confirmText="Delete"
          variant="danger"
        />
      ) : null}
    </div>
  );
}
