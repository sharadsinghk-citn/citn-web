import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export async function POST(request: NextRequest) {
  try {
    // ✅ Get token from cookie
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    // ✅ Read multipart form-data
    const formData = await request.formData();

    // ✅ Forward to backend
    const response = await fetch(
      `${API_BASE_URL}/api/students/add`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`, // 🔥 REQUIRED
        },
        body: formData, // 🔥 DO NOT JSON.stringify
      }
    );

    // ✅ Backend may send non-JSON on error
    const contentType = response.headers.get("content-type");

    if (!contentType || !contentType.includes("application/json")) {
      const text = await response.text();
      console.error("Backend non-JSON response:", text);

      return NextResponse.json(
        { message: "Backend error" },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });

  } catch (error) {
    console.error("Student add proxy error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
