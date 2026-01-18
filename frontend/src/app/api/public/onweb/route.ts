import { NextResponse } from "next/server";

export async function GET() {
  try {
    // 🌐 Backend URL
    const backendUrl = process.env.BACKEND_URL;

    if (!backendUrl) {
      return NextResponse.json(
        { message: "Backend URL missing" },
        { status: 500 }
      );
    }

    // 📡 Call backend API – NO AUTH REQUIRED
    const response = await fetch(
      `${backendUrl}/api/public/courses`,
      {
        method: "GET",
        headers: {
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
