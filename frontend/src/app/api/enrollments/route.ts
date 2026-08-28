import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { gzipJson } from "@/lib/gzipJson";

export async function GET(request: NextRequest) {
  const token = (await cookies()).get("token")?.value;

  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;
  if (!backendUrl) {
    return NextResponse.json({ message: "Backend URL missing" }, { status: 500 });
  }

  // Forward the query string (e.g. ?limit=50) — previously dropped,
  // which made every dashboard load fetch the full enrollments table.
  const query = request.nextUrl.searchParams.toString();
  const response = await fetch(
    `${backendUrl}/api/enrollments${query ? `?${query}` : ""}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    }
  );

  const data = await response.json();
  return gzipJson(request, data, response.status);
}
