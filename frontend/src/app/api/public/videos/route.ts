import { NextResponse } from "next/server";

const BACKEND =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL;

export async function GET(req: Request) {
  try {
    if (!BACKEND) return NextResponse.json([]);
    const url = new URL(req.url);
    const params = new URLSearchParams(url.search);
    params.set("platform", "YouTube");
    const res = await fetch(`${BACKEND}/api/public/social?${params.toString()}`, {
      cache: "no-store",
    });
    const data = await res.json();
    return NextResponse.json(Array.isArray(data) ? data : [], { status: 200 });
  } catch {
    return NextResponse.json([]);
  }
}
