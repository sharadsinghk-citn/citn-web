//C:\CITN\CITN WEB APP\frontend\src\app\api\student\[id]\marks\route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { gzipJson } from "@/lib/gzipJson";

const BACKEND =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:5000";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const res = await fetch(`${BACKEND}/api/students/${id}/marks`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

if (!res.ok) {
  let message = "Failed to fetch marks";

  try {
    const contentType = res.headers.get("content-type");
    if (contentType && contentType.includes("application/json")) {
      const error = await res.json();
      message = error.message || message;
    }
  } catch {}

  return NextResponse.json({ message }, { status: res.status });
}


    const data = await res.json();
    return gzipJson(request, data, res.status);
  } catch (err) {
    console.error("Marks proxy error:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}