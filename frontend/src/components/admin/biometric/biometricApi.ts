"use client";

/**
 * Client for /api/admin/biometric/* (proxied by src/app/api/admin/[...path]).
 * Errors carry the backend message and HTTP status so the UI can show them.
 */
export class BiometricApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function bioFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const headers: Record<string, string> = {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };
  if (options.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";

  const res = await fetch(`/api/admin/biometric/${path.replace(/^\/+/, "")}`, {
    ...options,
    headers,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new BiometricApiError(data?.message || `Request failed (${res.status})`, res.status, data?.code);
  }
  return data as T;
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const studentName = (s: { StudentFirstName?: string; StudentLastName?: string }) =>
  [s.StudentFirstName, s.StudentLastName].filter(Boolean).join(" ") || "—";
