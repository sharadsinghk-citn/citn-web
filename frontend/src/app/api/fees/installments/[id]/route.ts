//C:\CITN\CITN WEB APP\frontend\src\app\api\fees\installments\[id]\route.ts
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

    const res = await fetch(`${BACKEND}/api/fees/installments/${id}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });

  } catch (err) {
    console.error("Fetch installments error:", err);
    return NextResponse.json(
      {
        message: "Failed to fetch installment history",
        installments: [],
      },
      { status: 200 } // graceful fallback
    );
  }
}
