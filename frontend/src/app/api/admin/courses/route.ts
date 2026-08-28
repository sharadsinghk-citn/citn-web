import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { gzipJson } from "@/lib/gzipJson";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL!;

export async function GET(request: NextRequest) {
  const token = (await cookies()).get("token")?.value;
  if (!token) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const res = await fetch(
    `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/courses`,
    { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }
  );

  const data = await res.json();
  return gzipJson(request, data, res.status);
}

export async function POST(req: Request) {
  const token = (await cookies()).get("token")?.value;
  if (!token) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();

  const res = await fetch(`${BACKEND_URL}/api/admin/courses`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      // ❌ DON'T set Content-Type (FormData khud set karega)
    },
    body: formData,
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

