import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // ✅ Next 16: params is async
    const { id } = await context.params;

    if (!id) {
      return NextResponse.json(
        { message: "Course ID missing" },
        { status: 400 }
      );
    }

    // 🔐 Cookie-only auth
    const token = (await cookies()).get("token")?.value;
    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    // 🔁 Forward to backend
    const backendRes = await fetch(
      `${BACKEND_URL}/api/admin/courses/${id}/students`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }
    );

    // 🧠 Safe response parsing
    const contentType = backendRes.headers.get("content-type");
    const data = contentType?.includes("application/json")
      ? await backendRes.json()
      : await backendRes.text();

    return NextResponse.json(data, {
      status: backendRes.status,
    });

  } catch (error: any) {
    console.error("Course students proxy error:", error);
    return NextResponse.json(
      { message: "Course students proxy error" },
      { status: 500 }
    );
  }
}
