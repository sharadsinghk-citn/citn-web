import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(req: NextRequest) {
  try {
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const payload = await req.json();

    const backendUrl = `${process.env.BACKEND_URL}/api/admin/certificate/preview`;

    const backendRes = await fetch(backendUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const data = await backendRes.json();

    if (!backendRes.ok) {
      return NextResponse.json(data, { status: backendRes.status });
    }

    if (!data.previewUrl) {
      return NextResponse.json(
        { message: "Preview URL not received from backend" },
        { status: 500 }
      );
    }

    // 🔥 THIS IS THE MAGIC
    return NextResponse.json({
      previewUrl: data.previewUrl
    });

  } catch (err: any) {
    console.error("Certificate Preview Proxy Error:", err);

    return NextResponse.json(
      { message: err.message || "Certificate preview failed" },
      { status: 500 }
    );
  }
}
