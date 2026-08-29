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

export type PublicGalleryItem = {
  GalleryId?: number;
  Title?: string;
  Description?: string;
  ImageUrl?: string;
  AltText?: string;
  Featured?: boolean | number;
  DisplayOrder?: number;
  CategorySlug?: string;
  EventDate?: string;
};

export type PublicSocialItem = {
  SocialId: number;
  Platform?: string;
  ContentType?: string;
  Url: string;
  ExternalId?: string;
  Title?: string;
  Caption?: string;
  ThumbnailUrl?: string;
  Featured?: boolean | number;
  DisplayOrder?: number;
  PublishDate?: string;
  CreatedOn?: string;
};

export function youtubeEmbedUrl(item: PublicSocialItem): string {
  if (item.ExternalId) return `https://www.youtube.com/embed/${item.ExternalId}`;
  return item.Url;
}

export const CAMPUS_GALLERY_FALLBACK: PublicGalleryItem[] = [
  {
    Title: "Students",
    AltText: "CITN students together on campus",
    ImageUrl: "/gallery/classroom1.jpg",
  },
  {
    Title: "Computer lab",
    AltText: "CITN computer lab",
    ImageUrl: "/gallery/lab.jpg",
  },
  {
    Title: "Campus moment",
    AltText: "CITN faculty and students",
    ImageUrl: "/gallery/event.jpg",
  },
];

export function pickGalleryItems(list: PublicGalleryItem[], count = 5) {
  const withImage = list.filter((item) => item.ImageUrl);
  const featured = withImage.filter((item) => !!item.Featured);
  const rest = withImage.filter((item) => !item.Featured);
  const selected = [...featured, ...rest].slice(0, count);
  if (selected.length > 0) return selected;
  return CAMPUS_GALLERY_FALLBACK.slice(0, count);
}
