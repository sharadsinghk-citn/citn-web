"use client";

// Create/edit form for Dynamic Page Sections.
// Placement dropdowns are driven by the page registry — the admin can only
// pick (page, anchor, placement) combinations that really exist.

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowUp, Eye, ImagePlus, Loader2, Save, Trash2, X } from "lucide-react";
import imageCompression from "browser-image-compression";
import { adminCms, mediaUrl } from "@/lib/cms";
import {
  anchorsForPage,
  PAGE_SECTIONS_REGISTRY,
  SECTION_LIMITS,
  SECTION_TYPES,
  positionLabel,
  safeHref,
  type SectionCard,
  type SectionContent,
} from "@/lib/pageSections";
import { Badge, Field, TextInput, TextArea } from "@/components/admin/cmsUi";
import CtaField, { detectCtaMode, type CtaState } from "@/components/admin/CtaField";
import SectionMediaPicker from "@/components/admin/SectionMediaPicker";
import DynamicSectionRenderer from "@/components/sections/DynamicSectionRenderer";

type AdminSectionRow = {
  message?: string;
  Name?: string | null;
  PageKey?: string | null;
  AnchorKey?: string | null;
  Placement?: string | null;
  SectionType?: string | null;
  Status?: string | null;
  PublishFrom?: string | null;
  PublishUntil?: string | null;
  Title?: string | null;
  Subtitle?: string | null;
  Description?: string | null;
  ContentJson?: string | null;
  ImageUrl?: string | null;
  CtaLabel?: string | null;
  CtaUrl?: string | null;
  SecondaryCtaLabel?: string | null;
  SecondaryCtaUrl?: string | null;
};

type EditorForm = {
  Name: string;
  PageKey: string;
  AnchorKey: string;
  Placement: "before" | "after";
  SectionType: string;
  Status: "draft" | "published" | "archived";
  PublishFrom: string;
  PublishUntil: string;
  Title: string;
  Subtitle: string;
  Description: string;
  badge: string;
  theme: "light" | "dark";
  bgImage: string;
  imageSide: "left" | "right";
  imageAlt: string;
  eventDate: string;
  eventTime: string;
  location: string;
  videoUrl: string;
  columns: 2 | 3 | 4;
  cards: SectionCard[];
  CtaLabel: string;
  Cta: CtaState;
  SecondaryCtaLabel: string;
  SecondaryCta: CtaState;
  ImageUrl: string;
};

const BLANK: EditorForm = {
  Name: "",
  PageKey: "home",
  AnchorKey: "hero",
  Placement: "before",
  SectionType: "banner",
  Status: "draft",
  PublishFrom: "",
  PublishUntil: "",
  Title: "",
  Subtitle: "",
  Description: "",
  badge: "",
  theme: "light",
  bgImage: "",
  imageSide: "right",
  imageAlt: "",
  eventDate: "",
  eventTime: "",
  location: "",
  videoUrl: "",
  columns: 3,
  cards: [],
  CtaLabel: "",
  Cta: { mode: "internal", value: "" },
  SecondaryCtaLabel: "",
  SecondaryCta: { mode: "external", value: "" },
  ImageUrl: "",
};

function isoToLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function eventDateToInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function PageSectionEditor({ sectionId }: { sectionId?: number }) {
  const router = useRouter();
  const [form, setForm] = useState<EditorForm>(BLANK);
  const [loading, setLoading] = useState(!!sectionId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [picker, setPicker] = useState<null | "image" | "bgImage" | { card: number }>(null);
  const [livePreview, setLivePreview] = useState(false);

  const set = <K extends keyof EditorForm>(key: K, value: EditorForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    if (!sectionId) return;
    adminCms(`/page-sections/${sectionId}`)
      .then((data: unknown) => {
        const row = data as AdminSectionRow;
        if (!row || row.message) {
          setError(row?.message || "Section not found");
          return;
        }
        let content: Partial<SectionContent> = {};
        try { content = row.ContentJson ? JSON.parse(row.ContentJson) : {}; } catch { content = {}; }
        const cards = Array.isArray(content.cards) ? content.cards : [];
        setForm({
          ...BLANK,
          Name: row.Name || "",
          PageKey: row.PageKey || "home",
          AnchorKey: row.AnchorKey || "hero",
          Placement: row.Placement === "after" ? "after" : "before",
          SectionType: row.SectionType || "banner",
          Status: row.Status === "published" ? "published" : row.Status === "archived" ? "archived" : "draft",
          PublishFrom: isoToLocalInput(row.PublishFrom),
          PublishUntil: isoToLocalInput(row.PublishUntil),
          Title: row.Title || "",
          Subtitle: row.Subtitle || "",
          Description: row.Description || "",
          badge: content.badge || "",
          theme: content.theme === "dark" ? "dark" : "light",
          bgImage: content.bgImage || "",
          imageSide: content.imageSide === "left" ? "left" : "right",
          imageAlt: content.imageAlt || "",
          eventDate: eventDateToInput(content.eventDate),
          eventTime: content.eventTime || "",
          location: content.location || "",
          videoUrl: content.videoUrl || "",
          columns: content.columns === 2 || content.columns === 4 ? content.columns : 3,
          cards: cards as SectionCard[],
          CtaLabel: row.CtaLabel || "",
          Cta: { mode: detectCtaMode(row.CtaUrl || ""), value: row.CtaUrl || "" },
          SecondaryCtaLabel: row.SecondaryCtaLabel || "",
          SecondaryCta: { mode: detectCtaMode(row.SecondaryCtaUrl || ""), value: row.SecondaryCtaUrl || "" },
          ImageUrl: row.ImageUrl || "",
        });
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, [sectionId]);

  const anchors = useMemo(() => anchorsForPage(form.PageKey), [form.PageKey]);
  const type = form.SectionType;

  const buildContentJson = (): Record<string, unknown> => {
    const content: Record<string, unknown> = {};
    if (form.badge) content.badge = form.badge;
    if (form.theme === "dark") content.theme = "dark";
    if ((type === "banner" || type === "promo" || type === "cta") && form.bgImage) content.bgImage = form.bgImage;
    if ((type === "promo" || type === "imageText")) {
      if (form.imageSide === "left") content.imageSide = "left";
      if (form.imageAlt) content.imageAlt = form.imageAlt;
    }
    if (type === "event") {
      if (form.eventDate) content.eventDate = new Date(`${form.eventDate}T00:00:00`).toISOString();
      if (form.eventTime) content.eventTime = form.eventTime;
      if (form.location) content.location = form.location;
    }
    if (type === "video" && form.videoUrl) content.videoUrl = form.videoUrl;
    if (type === "cards") {
      if (form.columns !== 3) content.columns = form.columns;
      content.cards = form.cards.map((c) => ({
        ...(c.title ? { title: c.title } : {}),
        ...(c.description ? { description: c.description } : {}),
        ...(c.imageUrl ? { imageUrl: c.imageUrl } : {}),
        ...(c.badge ? { badge: c.badge } : {}),
        ...(c.ctaLabel && safeHref(c.ctaUrl) ? { ctaLabel: c.ctaLabel, ctaUrl: c.ctaUrl } : {}),
      }));
    }
    return content;
  };

  const validate = (): string => {
    if (!form.Name.trim()) return "Section name is required.";
    if (!anchors.some((a) => a.key === form.AnchorKey)) return "Pick a valid placement anchor for this page.";
    if (type === "video" && form.videoUrl && !/(youtube\.com|youtu\.be)/i.test(form.videoUrl)) {
      return "Video sections support YouTube URLs only.";
    }
    if ((form.PublishFrom || form.PublishUntil) && form.PublishFrom && form.PublishUntil) {
      if (new Date(form.PublishFrom) > new Date(form.PublishUntil)) {
        return "'Publish until' must be after 'publish from'.";
      }
    }
    return "";
  };

  const save = async (): Promise<number | null> => {
    const problem = validate();
    if (problem) {
      setError(problem);
      return null;
    }
    setError("");
    setSaving(true);
    try {
      const body = new FormData();
      body.append("name", form.Name);
      body.append("pageKey", form.PageKey);
      body.append("sectionType", form.SectionType);
      body.append("anchorKey", form.AnchorKey);
      body.append("placement", form.Placement);
      body.append("status", form.Status);
      body.append("publishFrom", form.PublishFrom);
      body.append("publishUntil", form.PublishUntil);
      body.append("title", form.Title);
      body.append("subtitle", form.Subtitle);
      body.append("description", form.Description);
      body.append("ctaLabel", form.CtaLabel);
      body.append("ctaUrl", form.Cta.value);
      body.append("secondaryCtaLabel", form.SecondaryCtaLabel);
      body.append("secondaryCtaUrl", form.SecondaryCta.value);
      body.append("imageUrl", form.ImageUrl);
      body.append("contentJson", JSON.stringify(buildContentJson()));
      if (file) body.append("file", file);
      if (sectionId) {
        await adminCms(`/page-sections/${sectionId}`, { method: "PUT", body });
        return sectionId;
      }
      const created = await adminCms("/page-sections", { method: "POST", body });
      return created?.id ?? null;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    const id = await save();
    if (id) router.push(`/admin/content/sections?saved=${id}`);
  };

  const handleSaveAndPreview = async () => {
    const id = await save();
    if (id) router.push(`/admin/content/sections/preview/${id}`);
  };

  const updateCard = (index: number, patch: Partial<SectionCard>) => {
    set("cards", form.cards.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const moveCard = (index: number, dir: -1 | 1) => {
    const next = [...form.cards];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    set("cards", next);
  };

  if (loading) {
    return <p className="py-10 text-center text-sm text-neutral-400">Loading section…</p>;
  }
  if (error && !sectionId && loading === false && !form.Name && error.includes("not found")) {
    return <p className="py-10 text-center text-sm text-rose-600">{error}</p>;
  }

  const previewSection = {
    SectionId: sectionId ?? 0,
    SectionType: form.SectionType,
    AnchorKey: form.AnchorKey,
    Placement: form.Placement,
    SortOrder: 0,
    Title: form.Title,
    Subtitle: form.Subtitle,
    Description: form.Description,
    ContentJson: JSON.stringify(buildContentJson()),
    ImageUrl: form.ImageUrl || (file ? URL.createObjectURL(file) : ""),
    CtaLabel: form.CtaLabel,
    CtaUrl: form.Cta.value,
    SecondaryCtaLabel: form.SecondaryCtaLabel,
    SecondaryCtaUrl: form.SecondaryCta.value,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/content/sections" className="text-sm text-stone-500 hover:text-stone-800">
            ← Page sections
          </Link>
          <h1 className="text-2xl font-bold">
            {sectionId ? "Edit section" : "New section"}
          </h1>
          <p className="text-sm text-neutral-500">
            {positionLabel(form.PageKey, form.Placement, form.AnchorKey)} · {form.PageKey} page
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setLivePreview((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-stone-700 hover:bg-stone-50"
          >
            <Eye size={15} /> {livePreview ? "Hide live preview" : "Live preview"}
          </button>
          <button
            onClick={handleSaveAndPreview}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-stone-700 hover:bg-stone-50 disabled:opacity-50"
          >
            <Eye size={15} /> Save & preview
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white disabled:opacity-50"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Save section
          </button>
        </div>
      </div>

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* --- placement --- */}
          <div className="rounded-xl border bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-stone-400">
              Where should it appear?
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Target page">
                <select
                  value={form.PageKey}
                  onChange={(e) => {
                    const pageKey = e.target.value;
                    const first = anchorsForPage(pageKey)[0]?.key || "hero";
                    setForm((f) => ({ ...f, PageKey: pageKey, AnchorKey: first }));
                  }}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  {PAGE_SECTIONS_REGISTRY.map((p) => (
                    <option key={p.key} value={p.key}>{p.label}</option>
                  ))}
                </select>
              </Field>
              <Field label="Insert">
                <select
                  value={form.Placement}
                  onChange={(e) => set("Placement", e.target.value === "after" ? "after" : "before")}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  <option value="before">Before</option>
                  <option value="after">After</option>
                </select>
              </Field>
              <Field label="Section (anchor)">
                <select
                  value={form.AnchorKey}
                  onChange={(e) => set("AnchorKey", e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  {anchors.map((a) => (
                    <option key={a.key} value={a.key}>{a.label}</option>
                  ))}
                </select>
              </Field>
            </div>
            <p className="mt-3 text-xs text-neutral-400">
              Anchors are the real sections of the selected page — this section will render exactly
              there, in the order set on the list page.
            </p>
          </div>

          {/* --- layout type --- */}
          <div className="rounded-xl border bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-[0.14em] text-stone-400">
              Layout type
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {SECTION_TYPES.map((t) => (
                <label
                  key={t.key}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition ${
                    form.SectionType === t.key ? "border-orange-400 bg-orange-50" : "hover:bg-stone-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="sectionType"
                    className="mt-1"
                    checked={form.SectionType === t.key}
                    onChange={() => set("SectionType", t.key)}
                  />
                  <span>
                    <span className="font-medium">{t.label}</span>
                    <span className="block text-xs text-neutral-500">{t.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* --- content --- */}
          <div className="space-y-4 rounded-xl border bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-400">
              Content
            </h2>
            <Field label={`Section title (max ${SECTION_LIMITS.title})`}>
              <TextInput
                value={form.Title}
                maxLength={SECTION_LIMITS.title}
                onChange={(e) => set("Title", e.target.value)}
                placeholder="AI Test Series 2026"
              />
            </Field>
            <Field label={`Subtitle (max ${SECTION_LIMITS.subtitle})`}>
              <TextInput
                value={form.Subtitle}
                maxLength={SECTION_LIMITS.subtitle}
                onChange={(e) => set("Subtitle", e.target.value)}
              />
            </Field>
            <Field label="Description">
              <TextArea
                rows={4}
                maxLength={SECTION_LIMITS.description}
                value={form.Description}
                onChange={(e) => set("Description", e.target.value)}
                placeholder="Plain text only — line breaks are kept."
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={`Badge / label (max ${SECTION_LIMITS.badge})`}>
                <TextInput
                  value={form.badge}
                  maxLength={SECTION_LIMITS.badge}
                  onChange={(e) => set("badge", e.target.value)}
                  placeholder="New"
                />
              </Field>
              <Field label="Style">
                <select
                  value={form.theme}
                  onChange={(e) => set("theme", e.target.value === "dark" ? "dark" : "light")}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                >
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </Field>
            </div>

            {type === "event" ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Event date">
                  <input
                    type="date"
                    value={form.eventDate}
                    onChange={(e) => set("eventDate", e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  />
                </Field>
                <Field label={`Event time (max ${SECTION_LIMITS.eventTime})`}>
                  <TextInput
                    value={form.eventTime}
                    maxLength={SECTION_LIMITS.eventTime}
                    onChange={(e) => set("eventTime", e.target.value)}
                    placeholder="10 AM – 2 PM"
                  />
                </Field>
                <Field label={`Location (max ${SECTION_LIMITS.location})`}>
                  <TextInput
                    value={form.location}
                    maxLength={SECTION_LIMITS.location}
                    onChange={(e) => set("location", e.target.value)}
                    placeholder="CITN Computer Lab"
                  />
                </Field>
              </div>
            ) : null}

            {type === "video" ? (
              <Field label="YouTube URL">
                <TextInput
                  value={form.videoUrl}
                  onChange={(e) => set("videoUrl", e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=…"
                />
              </Field>
            ) : null}
          </div>

          {/* --- media --- */}
          <div className="space-y-4 rounded-xl border bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-400">Media</h2>
            {type === "imageText" || type === "promo" || type === "event" ? (
              <Field label="Image">
                <ImageInput
                  url={form.ImageUrl}
                  file={file}
                  onPick={() => setPicker("image")}
                  onClear={() => { set("ImageUrl", ""); setFile(null); }}
                  onFile={(f) => setFile(f)}
                />
              </Field>
            ) : null}
            {type === "imageText" || type === "promo" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Image side">
                  <select
                    value={form.imageSide}
                    onChange={(e) => set("imageSide", e.target.value === "left" ? "left" : "right")}
                    className="w-full rounded-lg border px-3 py-2 text-sm"
                  >
                    <option value="right">Right</option>
                    <option value="left">Left</option>
                  </select>
                </Field>
                <Field label="Image alt text">
                  <TextInput
                    value={form.imageAlt}
                    maxLength={300}
                    onChange={(e) => set("imageAlt", e.target.value)}
                  />
                </Field>
              </div>
            ) : null}
            {type === "banner" || type === "promo" || type === "cta" ? (
              <Field label="Background image (optional, covers the section)">
                <ImageInput
                  url={form.bgImage}
                  onPick={() => setPicker("bgImage")}
                  onClear={() => set("bgImage", "")}
                />
              </Field>
            ) : null}
          </div>

          {/* --- cards --- */}
          {type === "cards" ? (
            <div className="space-y-4 rounded-xl border bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-400">
                  Cards ({form.cards.length}/{SECTION_LIMITS.cards})
                </h2>
                <select
                  value={form.columns}
                  onChange={(e) => set("columns", Number(e.target.value) === 2 ? 2 : Number(e.target.value) === 4 ? 4 : 3)}
                  className="rounded-lg border px-2 py-1.5 text-sm"
                >
                  <option value={2}>2 columns</option>
                  <option value={3}>3 columns</option>
                  <option value={4}>4 columns</option>
                </select>
              </div>
              {form.cards.map((card, i) => (
                <div key={i} className="space-y-3 rounded-lg border border-neutral-200 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-neutral-400">Card {i + 1}</span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => moveCard(i, -1)} className="rounded p-1 hover:bg-stone-100" aria-label="Move up">
                        <ArrowUp size={14} />
                      </button>
                      <button onClick={() => moveCard(i, 1)} className="rounded p-1 hover:bg-stone-100" aria-label="Move down">
                        <ArrowDown size={14} />
                      </button>
                      <button
                        onClick={() => set("cards", form.cards.filter((_, idx) => idx !== i))}
                        className="rounded p-1 text-rose-500 hover:bg-rose-50"
                        aria-label="Remove card"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <TextInput
                      value={card.title || ""}
                      maxLength={150}
                      onChange={(e) => updateCard(i, { title: e.target.value })}
                      placeholder="Card title"
                    />
                    <TextInput
                      value={card.badge || ""}
                      maxLength={40}
                      onChange={(e) => updateCard(i, { badge: e.target.value })}
                      placeholder="Badge (optional)"
                    />
                  </div>
                  <TextArea
                    rows={2}
                    maxLength={600}
                    value={card.description || ""}
                    onChange={(e) => updateCard(i, { description: e.target.value })}
                    placeholder="Short description"
                  />
                  <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                    <ImageInput
                      url={card.imageUrl || ""}
                      onPick={() => setPicker({ card: i })}
                      onClear={() => updateCard(i, { imageUrl: "" })}
                      compact
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <TextInput
                        value={card.ctaLabel || ""}
                        maxLength={SECTION_LIMITS.ctaLabel}
                        onChange={(e) => updateCard(i, { ctaLabel: e.target.value })}
                        placeholder="Link label (optional)"
                      />
                      <TextInput
                        value={card.ctaUrl || ""}
                        maxLength={SECTION_LIMITS.url}
                        onChange={(e) => updateCard(i, { ctaUrl: e.target.value })}
                        placeholder="/courses or https://…"
                      />
                    </div>
                  </div>
                </div>
              ))}
              <button
                onClick={() => set("cards", [...form.cards, { title: "", description: "" }])}
                disabled={form.cards.length >= SECTION_LIMITS.cards}
                className="rounded-lg border border-dashed border-neutral-300 px-4 py-2 text-sm text-neutral-500 hover:border-orange-400 hover:text-orange-700 disabled:opacity-40"
              >
                + Add card
              </button>
            </div>
          ) : null}

          {/* --- actions --- */}
          <div className="space-y-4 rounded-xl border bg-white p-5">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-400">
              Actions
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-3">
                <Field label={`Primary button text (max ${SECTION_LIMITS.ctaLabel})`}>
                  <TextInput
                    value={form.CtaLabel}
                    maxLength={SECTION_LIMITS.ctaLabel}
                    onChange={(e) => set("CtaLabel", e.target.value)}
                    placeholder="Register Now"
                  />
                </Field>
                <CtaField label="Primary action" state={form.Cta} onChange={(c) => set("Cta", c)} />
              </div>
              <div className="space-y-3">
                <Field label="Secondary button text">
                  <TextInput
                    value={form.SecondaryCtaLabel}
                    maxLength={SECTION_LIMITS.ctaLabel}
                    onChange={(e) => set("SecondaryCtaLabel", e.target.value)}
                  />
                </Field>
                <CtaField
                  label="Secondary action"
                  state={form.SecondaryCta}
                  onChange={(c) => set("SecondaryCta", c)}
                />
              </div>
            </div>
            <p className="text-xs text-neutral-400">
              Only safe destinations can be saved: internal pages, http(s) links, WhatsApp,
              mailto: and tel:. Scripts and unsafe links are stripped by the server.
            </p>
          </div>
        </div>

        {/* --- sidebar: status + schedule --- */}
        <div className="space-y-6">
          <div className="space-y-4 rounded-xl border bg-white p-5 xl:sticky xl:top-20">
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-400">
              Publish
            </h2>
            <Field label="Section name (admin only)">
              <TextInput
                value={form.Name}
                maxLength={SECTION_LIMITS.name}
                onChange={(e) => set("Name", e.target.value)}
                placeholder="AI Test Series Launch"
              />
            </Field>
            <Field label="Status">
              <select
                value={form.Status}
                onChange={(e) =>
                  set("Status", e.target.value as EditorForm["Status"])
                }
                className="w-full rounded-lg border px-3 py-2 text-sm"
              >
                <option value="draft">Draft (hidden publicly)</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
            <Field label="Publish from (optional)">
              <input
                type="datetime-local"
                value={form.PublishFrom}
                onChange={(e) => set("PublishFrom", e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Publish until (optional)">
              <input
                type="datetime-local"
                value={form.PublishUntil}
                onChange={(e) => set("PublishUntil", e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </Field>
            <p className="text-xs text-neutral-400">
              Leave the dates empty to keep the section active according to its status. Outside
              the window the server simply stops serving it — no frontend clock involved.
            </p>
          </div>

          {livePreview ? (
            <div className="space-y-2 rounded-xl border bg-white p-5">
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-400">
                Live preview (approximate)
              </h2>
              <p className="text-xs text-neutral-400">
                Saved layout · unsaved text — use “Save & preview” for the full-width check.
              </p>
              <div className="max-h-[420px] overflow-y-auto border-t pt-3">
                <DynamicSectionRenderer section={previewSection} />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {picker ? (
        <SectionMediaPicker
          title={
            picker === "bgImage"
              ? "Choose background image"
              : typeof picker === "object"
              ? "Choose card image"
              : "Choose section image"
          }
          onClose={() => setPicker(null)}
          onSelect={(url) => {
            if (picker === "bgImage") set("bgImage", url);
            else if (typeof picker === "object") updateCard(picker.card, { imageUrl: url });
            else { set("ImageUrl", url); setFile(null); }
            setPicker(null);
          }}
        />
      ) : null}
    </div>
  );
}

function ImageInput({
  url,
  file,
  onPick,
  onClear,
  onFile,
  compact = false,
}: {
  url: string;
  file?: File | null;
  onPick: () => void;
  onClear: () => void;
  onFile?: (file: File) => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const shown = file ? URL.createObjectURL(file) : url ? mediaUrl(url) : "";
  return (
    <div className={`flex items-center gap-3 ${compact ? "" : "w-full"}`}>
      {shown ? (
        <div className="relative">
          <img src={shown} alt="" className={`object-cover ${compact ? "h-12 w-16" : "h-16 w-24"} border`} />
          <button
            onClick={onClear}
            className="absolute -right-2 -top-2 rounded-full bg-neutral-900 p-1 text-white"
            aria-label="Remove image"
          >
            <X size={10} />
          </button>
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <button
          type="button"
          onClick={onPick}
          className="inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50"
        >
          <ImagePlus size={14} /> Choose from library
        </button>
        {onFile ? (
          <>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-xs text-stone-500 hover:text-stone-800"
            >
              …or upload a new image
            </button>
            <input
              ref={inputRef}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={async (e) => {
                const raw = e.target.files?.[0];
                e.target.value = "";
                if (!raw || !onFile) return;
                try {
                  const compressed = await imageCompression(raw, {
                    maxSizeMB: 0.6,
                    maxWidthOrHeight: 1920,
                    useWebWorker: true,
                  });
                  onFile(compressed);
                } catch {
                  onFile(raw); // compression is best-effort
                }
              }}
            />
          </>
        ) : null}
      </div>
    </div>
  );
}
