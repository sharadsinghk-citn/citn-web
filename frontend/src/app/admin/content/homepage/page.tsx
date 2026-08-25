"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2 } from "lucide-react";
import { adminCms, mediaUrl } from "@/lib/cms";
import { Badge, Field, Modal, TextArea, TextInput } from "@/components/admin/cmsUi";

export default function AdminHomepagePage() {
  const [tab, setTab] = useState<"slides" | "promos">("slides");
  const [slides, setSlides] = useState<any[]>([]);
  const [promos, setPromos] = useState<any[]>([]);
  const [editing, setEditing] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [s, p] = await Promise.all([adminCms("/slides"), adminCms("/promotions")]);
    setSlides(Array.isArray(s) ? s : []);
    setPromos(Array.isArray(p) ? p : []);
  };

  useEffect(() => {
    load().catch((e) => alert(e.message));
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const form = new FormData();
      if (tab === "slides") {
        form.append("heading", editing.Heading || "");
        form.append("subheading", editing.Subheading || "");
        form.append("description", editing.Description || "");
        form.append("ctaText", editing.CtaText || "");
        form.append("ctaUrl", editing.CtaUrl || "");
        form.append("published", editing.Published === false ? "0" : "1");
        form.append("displayOrder", String(editing.DisplayOrder || 0));
        if (file) form.append("file", file);
        if (editing.SlideId) await adminCms(`/slides/${editing.SlideId}`, { method: "PUT", body: form });
        else await adminCms("/slides", { method: "POST", body: form });
      } else {
        form.append("title", editing.Title || "");
        form.append("subtitle", editing.Subtitle || "");
        form.append("ctaText", editing.CtaText || "");
        form.append("ctaUrl", editing.CtaUrl || "");
        form.append("startDate", editing.StartDate ? String(editing.StartDate).slice(0, 16) : "");
        form.append("endDate", editing.EndDate ? String(editing.EndDate).slice(0, 16) : "");
        form.append("status", editing.Status || "published");
        form.append("featured", editing.Featured ? "1" : "0");
        form.append("displayOrder", String(editing.DisplayOrder || 0));
        if (file) form.append("file", file);
        if (editing.PromoId) await adminCms(`/promotions/${editing.PromoId}`, { method: "PUT", body: form });
        else await adminCms("/promotions", { method: "POST", body: form });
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
      <div>
        <h1 className="text-2xl font-bold">Homepage content</h1>
        <p className="text-sm text-neutral-500">Hero slides and time-bound promotions</p>
      </div>
      <div className="flex gap-2">
        <button onClick={() => setTab("slides")} className={`rounded-lg px-3 py-2 text-sm ${tab === "slides" ? "bg-neutral-900 text-white" : "border"}`}>
          Hero slides
        </button>
        <button onClick={() => setTab("promos")} className={`rounded-lg px-3 py-2 text-sm ${tab === "promos" ? "bg-neutral-900 text-white" : "border"}`}>
          Promotions
        </button>
        <button
          onClick={() =>
            setEditing(tab === "slides" ? { Published: true } : { Status: "published", Title: "" })
          }
          className="ml-auto inline-flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-sm text-white"
        >
          <Plus size={16} /> Add
        </button>
      </div>

      {tab === "slides" ? (
        <Table
          rows={slides}
          imageKey="ImageUrl"
          titleKey="Heading"
          extra={(r) => <Badge tone={r.Published ? "green" : "gray"}>{r.Published ? "Live" : "Off"}</Badge>}
          onEdit={setEditing}
          onDelete={async (r) => {
            if (!confirm("Delete slide?")) return;
            await adminCms(`/slides/${r.SlideId}`, { method: "DELETE" });
            load();
          }}
        />
      ) : (
        <Table
          rows={promos}
          imageKey="ImageUrl"
          titleKey="Title"
          extra={(r) => <Badge tone={r.LiveStatus === "published" ? "green" : "orange"}>{r.LiveStatus}</Badge>}
          onEdit={setEditing}
          onDelete={async (r) => {
            if (!confirm("Delete promotion?")) return;
            await adminCms(`/promotions/${r.PromoId}`, { method: "DELETE" });
            load();
          }}
        />
      )}

      {editing && (
        <Modal title={tab === "slides" ? "Hero slide" : "Promotion"} onClose={() => setEditing(null)}>
          <div className="grid gap-4 md:grid-cols-2">
            {tab === "slides" ? (
              <>
                <Field label="Heading"><TextInput value={editing.Heading || ""} onChange={(e) => setEditing({ ...editing, Heading: e.target.value })} /></Field>
                <Field label="Subheading"><TextInput value={editing.Subheading || ""} onChange={(e) => setEditing({ ...editing, Subheading: e.target.value })} /></Field>
                <div className="md:col-span-2"><Field label="Description"><TextArea rows={3} value={editing.Description || ""} onChange={(e) => setEditing({ ...editing, Description: e.target.value })} /></Field></div>
              </>
            ) : (
              <>
                <Field label="Title"><TextInput value={editing.Title || ""} onChange={(e) => setEditing({ ...editing, Title: e.target.value })} /></Field>
                <Field label="Subtitle"><TextInput value={editing.Subtitle || ""} onChange={(e) => setEditing({ ...editing, Subtitle: e.target.value })} /></Field>
                <Field label="Start"><TextInput type="datetime-local" value={toLocal(editing.StartDate)} onChange={(e) => setEditing({ ...editing, StartDate: e.target.value })} /></Field>
                <Field label="End"><TextInput type="datetime-local" value={toLocal(editing.EndDate)} onChange={(e) => setEditing({ ...editing, EndDate: e.target.value })} /></Field>
              </>
            )}
            <Field label="Button text"><TextInput value={editing.CtaText || ""} onChange={(e) => setEditing({ ...editing, CtaText: e.target.value })} /></Field>
            <Field label="Button URL"><TextInput value={editing.CtaUrl || ""} onChange={(e) => setEditing({ ...editing, CtaUrl: e.target.value })} /></Field>
            <Field label="Image"><input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} /></Field>
            <Field label="Order"><TextInput type="number" value={editing.DisplayOrder || 0} onChange={(e) => setEditing({ ...editing, DisplayOrder: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-6 flex justify-end gap-3">
            <button onClick={() => setEditing(null)} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>
            <button onClick={save} disabled={saving} className="rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white">{saving ? "Saving..." : "Save"}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function toLocal(value?: string) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

type HomepageRow = {
  SlideId?: number;
  PromoId?: number;
  ImageUrl?: string;
  Heading?: string;
  Title?: string;
  Published?: boolean | number;
  LiveStatus?: string;
  DisplayOrder?: number;
  [key: string]: unknown;
};

function Table({
  rows,
  imageKey,
  titleKey,
  extra,
  onEdit,
  onDelete,
}: {
  rows: HomepageRow[];
  imageKey: keyof HomepageRow;
  titleKey: keyof HomepageRow;
  extra: (row: HomepageRow) => React.ReactNode;
  onEdit: (row: HomepageRow) => void;
  onDelete: (row: HomepageRow) => void | Promise<void>;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-white">
      <table className="w-full text-sm">
        <thead className="bg-neutral-50 text-left">
          <tr>
            <th className="p-3">Image</th>
            <th className="p-3">Title</th>
            <th className="p-3">Status</th>
            <th className="p-3">Order</th>
            <th className="p-3"></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const image = row[imageKey];
            const title = row[titleKey];
            return (
              <tr key={String(row.SlideId || row.PromoId)} className="border-t">
                <td className="p-3">
                  {typeof image === "string" ? (
                    <img src={mediaUrl(image)} className="h-12 w-20 rounded object-cover" alt="" />
                  ) : (
                    "—"
                  )}
                </td>
                <td className="p-3 font-medium">{typeof title === "string" && title ? title : "Untitled"}</td>
                <td className="p-3">{extra(row)}</td>
                <td className="p-3">{String(row.DisplayOrder ?? "")}</td>
                <td className="p-3">
                  <button className="mr-2" onClick={() => onEdit(row)}><Pencil size={16} /></button>
                  <button className="text-rose-600" onClick={() => onDelete(row)}><Trash2 size={16} /></button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
