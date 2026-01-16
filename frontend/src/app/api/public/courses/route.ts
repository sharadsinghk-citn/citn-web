import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    // 🔐 Get token from cookies
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Not authenticated" },
        { status: 401 }
      );
    }

    // 🌐 Backend URL
    const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL;

    if (!backendUrl) {
      return NextResponse.json(
        { message: "Backend URL missing" },
        { status: 500 }
      );
    }

    // 📡 Call backend API
    const response = await fetch(
      `${backendUrl}/api/public/studentPublic/courses`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      }
    );

    const data = await response.json();

    // 🚨 Forward backend error properly
    if (!response.ok) {
      return NextResponse.json(
        { message: data?.message || "Backend error" },
        { status: response.status }
      );
    }

    // ✅ Success
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error("Public courses API error:", error);

    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
