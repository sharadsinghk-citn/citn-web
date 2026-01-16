import { NextResponse } from "next/server";

const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:5000";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> } // 🔴 params is async
) {
  try {
    const { id } = await context.params; // ✅ REQUIRED
    console.log("Public course API hit, id =", id); // 🔍 DEBUG

    const res = await fetch(
      `${BACKEND_URL}/api/public/courses/StudentPublic/${id}`,
      { cache: "no-store" }
    );

    if (!res.ok) {
      return NextResponse.json(
        { message: "Course not found" },
        { status: res.status }
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    console.error("Public course fetch error:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
