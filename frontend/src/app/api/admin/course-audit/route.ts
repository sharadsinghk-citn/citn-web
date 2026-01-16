import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

export async function GET() {
  try {
    // 🔐 Read token ONLY from HttpOnly cookie
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    // 🔁 Forward request to backend
    const res = await fetch(`${BACKEND_URL}/api/admin/course-audit`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const contentType = res.headers.get("content-type");
    const data = contentType?.includes("application/json")
      ? await res.json()
      : await res.text();

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("Course audit proxy error:", error);
    return NextResponse.json(
      { message: "Course audit proxy error" },
      { status: 500 }
    );
  }
}
