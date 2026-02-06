import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    // ✅ FIX: await params
    const { id } = await context.params;

    // ✅ OPTIONAL: auth token forward
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const backendUrl = `${process.env.BACKEND_URL}/api/fees/receipt/history/${id}`;

    const backendRes = await fetch(backendUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!backendRes.ok) {
      const text = await backendRes.text();
      return new NextResponse(text, {
        status: backendRes.status,
      });
    }

    const buffer = await backendRes.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          backendRes.headers.get("content-type") ||
          "application/pdf",
        "Content-Disposition":
          backendRes.headers.get("content-disposition") ||
          `inline; filename=receipt_${id}.pdf`,
      },
    });
  } catch (err: any) {
    console.error("Receipt proxy error:", err);
    return NextResponse.json(
      { message: err.message || "Receipt proxy failed" },
      { status: 500 }
    );
  }
}
