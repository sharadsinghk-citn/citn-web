import { NextRequest, NextResponse } from "next/server";

const BACKEND =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.NEXT_PUBLIC_URL ||
  "http://localhost:5000";

/**
 * Public certificate verification — no auth required.
 * Only exposes information already printed on the certificate.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ certNo: string }> }
) {
  try {
    const { certNo } = await context.params;

    const res = await fetch(
      `${BACKEND}/api/public/certificate/verify/${encodeURIComponent(certNo)}`,
      { cache: "no-store" }
    );

    const data = await res.json().catch(() => ({
      valid: false,
      message: "Verification service unavailable",
    }));

    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    console.error("Certificate Verify Proxy Error:", err);
    return NextResponse.json(
      { valid: false, message: "Verification service unavailable" },
      { status: 500 }
    );
  }
}
