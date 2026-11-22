import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.BACKEND_URL ||
  "http://localhost:5000";

export async function POST(request: NextRequest) {
  try {
    // ✅ Get token from Authorization header or cookie
    const headerAuth = request.headers.get("authorization");
    const cookieToken = (await cookies()).get("token")?.value;
    const rawToken = headerAuth || cookieToken;

    if (!rawToken) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const bearer = rawToken.startsWith("Bearer ") ? rawToken : `Bearer ${rawToken}`;

    // ✅ Read multipart form-data
    const formData = await request.formData();

    // ✅ Forward to backend
    const response = await fetch(
      `${API_BASE_URL}/api/students/add`,
      {
        method: "POST",
        headers: {
          Authorization: bearer,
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
