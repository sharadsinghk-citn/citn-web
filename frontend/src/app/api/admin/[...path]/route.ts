// frontend/src/app/api/admin/[...path]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { gzipJson } from "@/lib/gzipJson";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_URL ||
  process.env.BACKEND_URL ||
  "http://localhost:5000";

/* =========================
   TOKEN HELPER (COOKIE ONLY)
========================= */
async function getAuthHeader(): Promise<Record<string, string>> {
  const token = (await cookies()).get("token")?.value;

  if (!token) return {} as Record<string, string>;

  return {
    Authorization: `Bearer ${token}`,
  };
}


/* =========================
   ALL METHODS
========================= */
async function handler(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
  method: string
) {
  try {
    const { path = [] } = await context.params;

    const query = request.nextUrl.searchParams.toString();
    const url = `${API_BASE_URL}/api/admin/${path.join("/")}${
      query ? `?${query}` : ""
    }`;

const options: RequestInit = {
  method,
  headers: await getAuthHeader(),
  cache: "no-store",
};


if (method !== "GET") {
  const contentType = request.headers.get("content-type");

  if (contentType?.includes("multipart/form-data")) {
    // Forward FormData as-is
    options.body = await request.formData();
  } else {
    const rawBody = await request.text();
    if (rawBody) {
      options.headers = {
        ...options.headers,
        "Content-Type": "application/json",
      };

      options.body = rawBody;
    }
  }
}


    const response = await fetch(url, options);

    const contentType = response.headers.get("content-type");
    const data = contentType?.includes("application/json")
      ? await response.json()
      : await response.text();

    return gzipJson(request, data, response.status);
  } catch (err) {
    console.error("Admin proxy error:", err);
    return NextResponse.json(
      { message: "Admin proxy error" },
      { status: 500 }
    );
  }
}

/* =========================
   METHODS
========================= */
export const GET = (req: NextRequest, ctx: any) =>
  handler(req, ctx, "GET");

export const POST = (req: NextRequest, ctx: any) =>
  handler(req, ctx, "POST");

export const PUT = (req: NextRequest, ctx: any) =>
  handler(req, ctx, "PUT");

export const DELETE = (req: NextRequest, ctx: any) =>
  handler(req, ctx, "DELETE");
