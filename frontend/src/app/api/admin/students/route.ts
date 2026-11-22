import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { gzipJson } from "@/lib/gzipJson";

const BACKEND_URL =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5000";

export async function GET(request: NextRequest) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const res = await fetch(`${BACKEND_URL}/api/admin/students`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  return gzipJson(request, await res.json(), res.status);
}
