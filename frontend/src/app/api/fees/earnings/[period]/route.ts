// C:\CITN\CITN WEB APP\frontend\src\app\api\fees\earnings\[period]\route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND = process.env.BACKEND_URL!;

export async function GET(
  req: NextRequest,
  { params }: { params: { period: string } }
) {
  const token = (await cookies()).get("token")?.value;
  const res = await fetch(
    `${BACKEND}/api/fees/earnings/${params.period}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    }
  );
  return NextResponse.json(await res.json(), { status: res.status });
}
