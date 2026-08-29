"use client";

// Small shared building blocks for dynamic section renderers.
// Everything here is fail-safe: broken/missing media hides itself,
// invalid URLs never render.

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { isExternalHref, safeHref } from "@/lib/pageSections";
import { mediaUrl } from "@/lib/cms";

export function BadgeChip({ label, dark = false }: { label?: string | null; dark?: boolean }) {
  if (!label) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] ${
        dark ? "bg-orange-500 text-white" : "bg-orange-500 text-white"
      } px-2.5 py-1`}
    >
      {label}
    </span>
  );
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow">{children}</p>;
}

const BTN_PRIMARY =
  "inline-flex items-center justify-center gap-2 bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600";
const BTN_DARK_OUTLINE =
  "inline-flex items-center justify-center gap-2 border border-white/40 bg-transparent px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white hover:text-neutral-950";

/** Primary action button. Renders nothing without a safe href. */
export function CtaLink({
  label,
  url,
}: {
  label?: string | null;
  url?: string | null;
}) {
  const href = safeHref(url);
  if (!href || !label) return null;
  const className = BTN_PRIMARY;
  const external = isExternalHref(href);
  const inner = (
    <>
      {label}
      {external ? <ArrowUpRight size={15} /> : null}
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {inner}
    </a>
  ) : (
    <Link href={href} className={className}>
      {inner}
    </Link>
  );
}

/** Secondary (outline) action button. */
export function CtaLinkOutline({
  label,
  url,
  dark = false,
}: {
  label?: string | null;
  url?: string | null;
  dark?: boolean;
}) {
  const href = safeHref(url);
  if (!href || !label) return null;
  const external = isExternalHref(href);
  return external ? (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={dark ? BTN_DARK_OUTLINE : "btn-outline"}
    >
      {label}
    </a>
  ) : (
    <Link href={href} className={dark ? BTN_DARK_OUTLINE : "btn-outline"}>
      {label}
    </Link>
  );
}

/** Inline text link used inside cards. */
export function CtaTextLink({ label, url }: { label?: string | null; url?: string | null }) {
  const href = safeHref(url);
  if (!href || !label) return null;
  const external = isExternalHref(href);
  const cls =
    "mt-4 inline-flex items-center gap-1 text-sm font-semibold text-orange-700 hover:text-orange-800";
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {label} <ArrowUpRight size={14} />
    </a>
  ) : (
    <Link href={href} className={cls}>
      {label} <ArrowUpRight size={14} />
    </Link>
  );
}

/** CMS image that hides itself if the file is missing/unreachable. */
export function SafeImage({
  src,
  alt,
  className,
}: {
  src?: string | null;
  alt?: string | null;
  className?: string;
}) {
  const resolved = mediaUrl(src);
  if (!resolved) return null;
  return (
    <img
      src={resolved}
      alt={alt || ""}
      loading="lazy"
      className={className}
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
    />
  );
}

/** Plain-text with preserved line breaks for admin descriptions. */
export function DescriptionText({ text, className }: { text?: string | null; className?: string }) {
  if (!text) return null;
  return <p className={className ?? "muted-copy mt-3"}>{text}</p>;
}
