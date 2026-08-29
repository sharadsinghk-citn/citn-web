import { NextResponse } from "next/server";

const BACKEND =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL;

// One request per page-load from the browser; the backend answers from a
// 30s in-memory cache and only returns published, in-schedule sections.
export async function GET(req: Request) {
  try {
    if (!BACKEND) return NextResponse.json([]);
    const url = new URL(req.url);
    const res = await fetch(`${BACKEND}/api/public/page-sections${url.search}`, {
      cache: "no-store",
    });
    const data = await res.json();
    return NextResponse.json(Array.isArray(data) ? data : [], { status: 200 });
  } catch {
    return NextResponse.json([]);
  }
}
