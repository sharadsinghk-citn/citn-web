// C:\CITN\CITN WEB APP\frontend\src\app\api\fees\pending\route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND = process.env.BACKEND_URL!;

export async function GET() {
  const token = (await cookies()).get("token")?.value;
  const res = await fetch(`${BACKEND}/api/fees/pending`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return NextResponse.json(await res.json(), { status: res.status });
}
