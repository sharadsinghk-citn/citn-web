"use client";

// Preview a section (draft or published) at desktop / tablet / mobile
// widths using the exact same renderer as the public pages.

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Monitor, Smartphone, Tablet } from "lucide-react";
import { adminCms } from "@/lib/cms";
import { pageLabel, positionLabel } from "@/lib/pageSections";
import { Badge } from "@/components/admin/cmsUi";
import DynamicSectionRenderer from "@/components/sections/DynamicSectionRenderer";

type PreviewRow = {
  SectionId: number;
  Name: string;
  PageKey: string;
  AnchorKey: string;
  Placement: string;
  SectionType: string;
  SortOrder: number;
  Status: string;
  Title?: string | null;
  Subtitle?: string | null;
  Description?: string | null;
  ContentJson?: string | null;
  ImageUrl?: string | null;
  AltText?: string | null;
  CtaLabel?: string | null;
  CtaUrl?: string | null;
  SecondaryCtaLabel?: string | null;
  SecondaryCtaUrl?: string | null;
};

const DEVICES = [
  { key: "desktop", label: "Desktop", icon: Monitor, width: "w-full" },
  { key: "tablet", label: "Tablet", icon: Tablet, width: "max-w-[834px]" },
  { key: "mobile", label: "Mobile", icon: Smartphone, width: "max-w-[390px]" },
] as const;

export default function SectionPreview({ sectionId }: { sectionId: string }) {
  const [row, setRow] = useState<PreviewRow | null>(null);
  const [error, setError] = useState("");
  const [device, setDevice] = useState<(typeof DEVICES)[number]["key"]>("desktop");

  useEffect(() => {
    adminCms(`/page-sections/${sectionId}`)
      .then((data: unknown) => {
        const row = data as PreviewRow;
        if (!row || (row as { message?: string }).message) {
          setError((row as { message?: string })?.message || "Section not found");
        } else {
          setRow(row);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load"));
  }, [sectionId]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/content/sections" className="text-sm text-stone-500 hover:text-stone-800">
            ← Page sections
          </Link>
          {row ? (
            <>
              <h1 className="text-2xl font-bold">{row.Name}</h1>
              <p className="flex flex-wrap items-center gap-2 text-sm text-neutral-500">
                {pageLabel(row.PageKey)} · {positionLabel(row.PageKey, row.Placement, row.AnchorKey)}
                <Badge tone={row.Status === "published" ? "green" : "gray"}>{row.Status}</Badge>
              </p>
            </>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex overflow-hidden rounded-lg border">
            {DEVICES.map((d) => (
              <button
                key={d.key}
                onClick={() => setDevice(d.key)}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm ${
                  device === d.key ? "bg-neutral-900 text-white" : "text-stone-600 hover:bg-stone-50"
                }`}
              >
                <d.icon size={15} /> <span className="hidden sm:inline">{d.label}</span>
              </button>
            ))}
          </div>
          <Link
            href={`/admin/content/sections/${sectionId}`}
            className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm text-white"
          >
            <ArrowLeft size={15} /> Edit
          </Link>
        </div>
      </div>

      {row && row.Status !== "published" ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This section is <strong>{row.Status}</strong> — it is not visible on the public page.
          Publish it from the list or the editor when it is ready.
        </p>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
      ) : null}

      <div className="rounded-xl border bg-white p-4">
        <div className="mx-auto transition-all" style={{ maxWidth: device === "desktop" ? "100%" : device === "tablet" ? 834 : 390 }}>
          <div className="bg-[#fafafa] p-2 md:p-4">
            {row ? (
              <DynamicSectionRenderer
                section={{
                  SectionId: row.SectionId,
                  SectionType: row.SectionType,
                  AnchorKey: row.AnchorKey,
                  Placement: row.Placement === "after" ? "after" : "before",
                  SortOrder: row.SortOrder,
                  Title: row.Title,
                  Subtitle: row.Subtitle,
                  Description: row.Description,
                  ContentJson: row.ContentJson,
                  ImageUrl: row.ImageUrl,
                  AltText: row.AltText,
                  CtaLabel: row.CtaLabel,
                  CtaUrl: row.CtaUrl,
                  SecondaryCtaLabel: row.SecondaryCtaLabel,
                  SecondaryCtaUrl: row.SecondaryCtaUrl,
                }}
              />
            ) : error ? null : (
              <p className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-400">
                <Loader2 size={16} className="animate-spin" /> Loading preview…
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
