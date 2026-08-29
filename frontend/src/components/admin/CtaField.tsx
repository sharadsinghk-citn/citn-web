"use client";

// CTA link editor: admin picks an action type, the field fills/validates
// accordingly. Reuses the site's existing destinations (WhatsApp number,
// Instagram/YouTube profiles from the social managers) as presets.

import { INTERNAL_PAGE_OPTIONS, SITE_LINK_PRESETS, SECTION_LIMITS } from "@/lib/pageSections";

export type CtaState = { mode: string; value: string };

export function detectCtaMode(url: string): string {
  const raw = String(url || "").trim();
  if (!raw) return "internal";
  if (raw.startsWith("/")) return "internal";
  if (/wa\.me\//i.test(raw)) return "whatsapp";
  if (/instagram\.com|instagr\.am/i.test(raw)) return "instagram";
  if (/youtube\.com|youtu\.be/i.test(raw)) return "youtube";
  if (/^mailto:/i.test(raw)) return "email";
  if (/^tel:/i.test(raw)) return "phone";
  return "external";
}

export const CTA_MODES: { value: string; label: string }[] = [
  { value: "internal", label: "Internal page" },
  { value: "external", label: "External URL" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "instagram", label: "Instagram" },
  { value: "youtube", label: "YouTube" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
];

function placeholderFor(mode: string): string {
  switch (mode) {
    case "internal": return "/courses";
    case "whatsapp": return "https://wa.me/91XXXXXXXXXX";
    case "instagram": return "https://www.instagram.com/…";
    case "youtube": return "https://www.youtube.com/…";
    case "email": return "mailto:info@citn.in";
    case "phone": return "tel:+919911011767";
    default: return "https://example.com/landing-page";
  }
}

export default function CtaField({
  label,
  state,
  onChange,
}: {
  label: string;
  state: CtaState;
  onChange: (next: CtaState) => void;
}) {
  const setMode = (mode: string) => {
    let value = state.value;
    if (mode === "whatsapp" && detectCtaMode(value) !== "whatsapp") {
      value = SITE_LINK_PRESETS.find((p) => p.label.startsWith("WhatsApp"))?.url ?? value;
    } else if (mode === "instagram" && detectCtaMode(value) !== "instagram") {
      value = SITE_LINK_PRESETS.find((p) => p.label.startsWith("Instagram"))?.url ?? value;
    } else if (mode === "youtube" && detectCtaMode(value) !== "youtube") {
      value = SITE_LINK_PRESETS.find((p) => p.label.startsWith("YouTube"))?.url ?? value;
    } else if (mode === "email" && !/^mailto:/i.test(value)) {
      value = "mailto:info@citn.in";
    } else if (mode === "phone" && !/^tel:/i.test(value)) {
      value = "tel:+919911011767";
    }
    onChange({ mode, value });
  };

  return (
    <div>
      <span className="mb-1 block font-medium text-neutral-700">{label}</span>
      <div className="grid gap-2 sm:grid-cols-[180px_1fr]">
        <select
          value={state.mode}
          onChange={(e) => setMode(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm"
        >
          {CTA_MODES.map((m) => (
            <option key={m.value} value={m.value}>{m.label}</option>
          ))}
        </select>
        {state.mode === "internal" ? (
          <select
            value={INTERNAL_PAGE_OPTIONS.some((o) => o.url === state.value) ? state.value : "__custom"}
            onChange={(e) => {
              if (e.target.value === "__custom") {
                onChange({ mode: "internal", value: state.value || "/" });
              } else {
                onChange({ mode: "internal", value: e.target.value });
              }
            }}
            className="rounded-lg border px-3 py-2 text-sm"
          >
            {INTERNAL_PAGE_OPTIONS.map((o) => (
              <option key={o.url} value={o.url}>{o.label} ({o.url})</option>
            ))}
            <option value="__custom">Custom path…</option>
          </select>
        ) : null}
        {state.mode === "internal" && !INTERNAL_PAGE_OPTIONS.some((o) => o.url === state.value) ? (
          <input
            value={state.value}
            maxLength={SECTION_LIMITS.url}
            onChange={(e) => onChange({ mode: "internal", value: e.target.value })}
            placeholder="/my-page"
            className="rounded-lg border px-3 py-2 text-sm sm:col-span-2"
          />
        ) : null}
        {state.mode !== "internal" ? (
          <div className="space-y-1">
            <input
              value={state.value}
              maxLength={SECTION_LIMITS.url}
              onChange={(e) => onChange({ mode: state.mode, value: e.target.value })}
              placeholder={placeholderFor(state.mode)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
            {SITE_LINK_PRESETS.filter((p) => p.label.toLowerCase().startsWith(state.mode)).map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => onChange({ mode: state.mode, value: p.url })}
                className="text-xs text-orange-700 hover:underline"
              >
                Use {p.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
