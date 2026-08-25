export const backendBase =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "";

export function mediaUrl(path?: string | null) {
  if (!path) return "";
  if (path.startsWith("http") || path.startsWith("/gallery/")) return path;
  return `${backendBase}${path}`;
}

export async function adminCms(path: string, init: RequestInit = {}) {
  const res = await fetch(`/api/admin/cms${path}`, {
    cache: "no-store",
    ...init,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || "Request failed");
  }
  return data;
}

export async function publicCms(path: string) {
  const res = await fetch(`/api/public${path}`, { cache: "no-store" });
  const data = await res.json().catch(() => []);
  return data;
}
