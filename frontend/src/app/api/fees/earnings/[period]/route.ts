// C:\CITN\CITN WEB APP\frontend\src\app\api\fees\earnings\[period]\route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND = process.env.BACKEND_URL!;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ period: string }> }
) {
  try {
    const { period } = await context.params;

    const token = (await cookies()).get("token")?.value;

    const res = await fetch(
      `${BACKEND}/api/fees/earnings/${period}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      }
    );

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("Fees earnings error:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
