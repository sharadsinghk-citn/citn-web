import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { gzipJson } from "@/lib/gzipJson";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_URL ||
  process.env.BACKEND_URL ||
  "http://localhost:5000";

/* =========================
   AUTH HEADER HELPER
========================= */
async function getAuthHeader(req: NextRequest): Promise<Record<string, string>> {
  const cookieToken = (await cookies()).get("token")?.value;
  const headerToken = req.headers.get("authorization");

  const token = headerToken || cookieToken;
  if (!token) return {};

  return {
    Authorization: token.startsWith("Bearer ")
      ? token
      : `Bearer ${token}`,
  };
}


/* =========================
   MAIN HANDLER
========================= */
async function handler(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
  method: string
) {
  try {
    // ✅ Next.js 15 params fix
    const { path = [] } = await context.params;

    const query = request.nextUrl.searchParams.toString();

    const backendUrl = `${BACKEND_URL}/api/teacher/${path.join("/")}${
      query ? `?${query}` : ""
    }`;

    const headers: HeadersInit = {
      ...(await getAuthHeader(request)),
    };

    const options: RequestInit = {
      method,
      headers,
      cache: "no-store",
    };

    // Body handling
    if (method !== "GET") {
      const contentType = request.headers.get("content-type");

      if (contentType?.includes("multipart/form-data")) {
        // ✅ File upload
        options.body = await request.formData();
      } else {
        const rawBody = await request.text();
        if (rawBody) {
          options.headers = {
            ...headers,
            "Content-Type": "application/json",
          };
          options.body = rawBody;
        }
      }
    }

    const response = await fetch(backendUrl, options);

    const resContentType = response.headers.get("content-type");
    const data =
      resContentType?.includes("application/json")
        ? await response.json()
        : await response.text();

    return gzipJson(request, data, response.status);
  } catch (err) {
    console.error("Teacher proxy error:", err);
    return NextResponse.json(
      { message: "Teacher proxy error" },
      { status: 500 }
    );
  }
}

/* =========================
   HTTP METHODS
========================= */
export const GET = (req: NextRequest, ctx: any) =>
  handler(req, ctx, "GET");

export const POST = (req: NextRequest, ctx: any) =>
  handler(req, ctx, "POST");

export const PUT = (req: NextRequest, ctx: any) =>
  handler(req, ctx, "PUT");

export const DELETE = (req: NextRequest, ctx: any) =>
  handler(req, ctx, "DELETE");
