import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_URL ||
  "http://localhost:5000";

/**
 * Generates a certificate AND persists it in the database.
 * If a certificate already exists for the same student + course + type,
 * the backend returns the existing record instead of duplicating it.
 */
export async function POST(req: NextRequest) {
  try {
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const payload = await req.json();

    const backendUrl = `${BACKEND}/api/admin/certificate/generate`;

    const backendRes = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
      cache: "no-store",
    });

    const data = await backendRes.json();

    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    // Pass the full result through (certificate record, alreadyExists
    // flag and previewUrl for backward compatibility).
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err: any) {
    console.error("Certificate Generate Proxy Error:", err);

    return NextResponse.json(
      { message: err.message || "Certificate generation failed" },
      { status: 500 }
    );
  }
}
