import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND = process.env.BACKEND_URL!;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    // ✅ IMPORTANT FIX
    const { id } = await context.params;

    const res = await fetch(`${BACKEND}/api/fees/summary/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });

  } catch (err) {
    console.error("Fetch fee summary error:", err);
    return NextResponse.json(
      {
        message: "Failed to fetch fee summary",
        TotalFee: 0,
        TotalPaid: 0,
        PendingFee: 0,
        LastPaymentDate: null,
      },
      { status: 200 } // graceful fallback
    );
  }
}
