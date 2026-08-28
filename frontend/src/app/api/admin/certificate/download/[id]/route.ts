import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_URL ||
  "http://localhost:5000";

/**
 * Streams a stored certificate file (PDF/DOCX) for the ADMIN.
 * Supports ?format=pdf|docx and ?inline=1 for in-browser preview.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const query = req.nextUrl.searchParams.toString();
    const url = `${BACKEND}/api/admin/certificate/${id}/download${
      query ? `?${query}` : ""
    }`;

    const backendRes = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });

    if (!backendRes.ok) {
      const data = await backendRes.json().catch(() => ({
        message: "Certificate download failed",
      }));
      return NextResponse.json(data, { status: backendRes.status });
    }

    const headers = new Headers();
    headers.set(
      "Content-Type",
      backendRes.headers.get("content-type") || "application/octet-stream"
    );
    const disposition = backendRes.headers.get("content-disposition");
    if (disposition) headers.set("Content-Disposition", disposition);

    return new NextResponse(backendRes.body, {
      status: 200,
      headers,
    });
  } catch (err: any) {
    console.error("Certificate Download Proxy Error:", err);
    return NextResponse.json(
      { message: err.message || "Certificate download failed" },
      { status: 500 }
    );
  }
}
