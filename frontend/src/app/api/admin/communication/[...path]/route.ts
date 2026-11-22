import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { gzipJson } from "@/lib/gzipJson";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.BACKEND_URL ||
  "http://localhost:5000";

async function getAuthHeader(request: NextRequest): Promise<Record<string, string>> {
  const headerAuth = request.headers.get("authorization");
  if (headerAuth) {
    return {
      Authorization: headerAuth.startsWith("Bearer ")
        ? headerAuth
        : `Bearer ${headerAuth}`,
    };
  }

  const cookieToken = (await cookies()).get("token")?.value;
  if (cookieToken) {
    return {
      Authorization: cookieToken.startsWith("Bearer ")
        ? cookieToken
        : `Bearer ${cookieToken}`,
    };
  }

  return {};
}

async function proxy(
  request: NextRequest,
  context: { params: Promise<{ path?: string[] }> },
  method: string
) {
  try {
    const { path = [] } = await context.params;
    const query = request.nextUrl.searchParams.toString();
    const targetUrl = `${API_BASE_URL}/api/admin/communication/${path.join("/")}${
      query ? `?${query}` : ""
    }`;

    const headers: Record<string, string> = {
      ...(await getAuthHeader(request)),
    };

    const options: RequestInit = {
      method,
      headers,
      cache: "no-store",
    };

    if (method !== "GET" && method !== "HEAD") {
      const rawBody = await request.text();
      if (rawBody) {
        headers["Content-Type"] = "application/json";
        options.body = rawBody;
      }
    }

    const upstream = await fetch(targetUrl, options);
    const contentType = upstream.headers.get("content-type") || "";

    // Preserve raw CSV download stream/headers for report exports
    if (contentType.includes("text/csv")) {
      const csvText = await upstream.text();
      const disposition =
        upstream.headers.get("content-disposition") ||
        'attachment; filename="campaign_report.csv"';
      return new NextResponse(csvText, {
        status: upstream.status,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": disposition,
          "Cache-Control": "no-store",
        },
      });
    }

    const payload = contentType.includes("application/json")
      ? await upstream.json()
      : { message: await upstream.text() };

    return gzipJson(request, payload, upstream.status);
  } catch (error: any) {
    console.error("Communication API proxy error:", error);
    return NextResponse.json(
      {
        message: "Unable to reach CITN Communication backend service",
        error: error?.message || "Upstream network failure",
      },
      { status: 502 }
    );
  }
}

export const GET = (req: NextRequest, ctx: any) => proxy(req, ctx, "GET");
export const POST = (req: NextRequest, ctx: any) => proxy(req, ctx, "POST");
export const PUT = (req: NextRequest, ctx: any) => proxy(req, ctx, "PUT");
export const DELETE = (req: NextRequest, ctx: any) => proxy(req, ctx, "DELETE");
