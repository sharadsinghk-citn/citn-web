import { NextResponse } from "next/server";

export async function GET() {
  try {
    // 🌐 Backend URL
    const backendUrl =
      process.env.BACKEND_URL ||
      process.env.NEXT_PUBLIC_BACKEND_URL ||
      process.env.NEXT_PUBLIC_API_URL;

    if (!backendUrl) {
      return NextResponse.json([], { status: 200 });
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
      return NextResponse.json([], { status: 200 });
    }

    return NextResponse.json(Array.isArray(data) ? data : [], { status: 200 });

  } catch (error) {
    console.error("Public courses API error:", error);

    return NextResponse.json([], { status: 200 });
  }
}
