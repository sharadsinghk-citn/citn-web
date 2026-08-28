import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { gzipJson } from "@/lib/gzipJson";

const BACKEND_URL = process.env.BACKEND_URL!;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  // Fetch the single student (previously this ignored the id and
  // returned the FULL students list — 515 KB measured — which the
  // details page then treated as one student).
  const { id } = await context.params;
  const res = await fetch(`${BACKEND_URL}/api/students/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  return gzipJson(request, await res.json(), res.status);
}
