import { NextResponse } from "next/server";

const BACKEND =
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.NEXT_PUBLIC_API_URL;

export async function GET() {
  try {
    if (!BACKEND) return NextResponse.json({ categories: [], tags: [] });
    const res = await fetch(`${BACKEND}/api/public/course-filters`, {
      cache: "no-store",
    });
    const data = await res.json();
    return NextResponse.json({
      categories: Array.isArray(data?.categories) ? data.categories : [],
      tags: Array.isArray(data?.tags) ? data.tags : [],
    });
  } catch {
    return NextResponse.json({ categories: [], tags: [] });
  }
}
