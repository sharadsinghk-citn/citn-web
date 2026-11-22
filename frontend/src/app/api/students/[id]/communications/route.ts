import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { gzipJson } from "@/lib/gzipJson";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.BACKEND_URL ||
  "http://localhost:5000";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const headerAuth = request.headers.get("authorization");
    const cookieToken = (await cookies()).get("token")?.value;
    const rawToken = headerAuth || cookieToken;

    if (!rawToken) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const bearer = rawToken.startsWith("Bearer ") ? rawToken : `Bearer ${rawToken}`;
    const query = request.nextUrl.searchParams.toString();
    const upstream = await fetch(
      `${API_BASE_URL}/api/students/${encodeURIComponent(id)}/communications${
        query ? `?${query}` : ""
      }`,
      {
        headers: { Authorization: bearer },
        cache: "no-store",
      }
    );

    const payload = await upstream.json();
    return gzipJson(request, payload, upstream.status);
  } catch (err: any) {
    return NextResponse.json(
      { message: "Failed to load student communication history", error: err?.message },
      { status: 500 }
    );
  }
}
