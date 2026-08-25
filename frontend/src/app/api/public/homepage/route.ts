import { NextResponse } from "next/server";

const BACKEND =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL;

export async function GET() {
  try {
    if (!BACKEND) return NextResponse.json({ slides: [], promotions: [] });
    const res = await fetch(`${BACKEND}/api/public/homepage`, { cache: "no-store" });
    const data = await res.json();
    return NextResponse.json({
      slides: Array.isArray(data?.slides) ? data.slides : [],
      promotions: Array.isArray(data?.promotions) ? data.promotions : [],
    });
  } catch {
    return NextResponse.json({ slides: [], promotions: [] });
  }
}
