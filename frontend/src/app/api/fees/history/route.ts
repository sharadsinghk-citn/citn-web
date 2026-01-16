import { NextResponse, NextRequest } from "next/server";
import { cookies } from "next/headers";

const BACKEND = process.env.BACKEND_URL!;

export async function GET(request: NextRequest) {
  try {
    const token = (await cookies()).get("token")?.value;
    const { searchParams } = new URL(request.url);
    
    const year = searchParams.get("year");
    const period = searchParams.get("period");
    const month = searchParams.get("month");

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    let url = `${BACKEND}/api/fees/audit/fees/history`;
    
    // Add query params if present
    const params = new URLSearchParams();
    if (year && year !== "all") params.append("year", year);
    if (period && period !== "all") params.append("period", period);
    if (month && month !== "all") params.append("month", month);
    
    if (params.toString()) {
      url += `?${params.toString()}`;
    }

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    console.error("Fee audit error:", err);
    return NextResponse.json(
      { message: "Failed to fetch fee audit data" },
      { status: 500 }
    );
  }
}