"use client";

export type CommTabKey =
  | "overview"
  | "individual"
  | "bulk"
  | "fee-reminders"
  | "festivals"
  | "campaigns"
  | "templates"
  | "queue"
  | "preferences"
  | "settings";

export function getAuthHeaders(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function commFetch<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const cleanEndpoint = endpoint.replace(/^\/+/, "");
  const headers: Record<string, string> = {
    ...getAuthHeaders(),
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && typeof options.body === "string" && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`/api/admin/communication/${cleanEndpoint}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err: any = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.payload = data;
    throw err;
  }
  return data as T;
}

export function formatCurrency(amount: number | string | null | undefined): string {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return "₹0";
  return `₹${num.toLocaleString("en-IN")}`;
}

export function formatDateTime(value?: string | Date | null): string {
  if (!value) return "—";
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function statusBadgeClass(status?: string | null): string {
  const s = String(status || "").toUpperCase();
  if (
    [
      "ONLINE",
      "CONNECTED",
      "DELIVERED",
      "ACCEPTED",
      "SENT",
      "COMPLETED",
      "ELIGIBLE",
      "READY",
      "PASS",
      "CLOSED",
    ].includes(s)
  ) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (
    [
      "DEGRADED",
      "RUNNING",
      "QUEUED",
      "SENDING",
      "PROCESSING",
      "PENDING",
      "SCHEDULED",
      "PAUSED",
      "NEEDS_REVIEW",
      "WARN",
      "HALF_OPEN",
      "PENDING_APPROVAL",
      "AMBIGUOUS",
      "FALLBACK_TRIGGERED",
      "RETRYING",
    ].includes(s)
  ) {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  if (
    [
      "OFFLINE",
      "DISCONNECTED",
      "AUTHENTICATION_ERROR",
      "RATE_LIMITED",
      "FAILED",
      "CANCELLED",
      "BLOCK",
      "OPEN",
      "OPTED_OUT",
      "ERROR",
      "COMPLETED_WITH_ERRORS",
    ].includes(s)
  ) {
    return "bg-red-50 text-red-700 border-red-200";
  }
  return "bg-stone-100 text-stone-700 border-stone-200";
}
