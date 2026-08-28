import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { gzipJson } from "@/lib/gzipJson";

const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL;

async function withAuthFetch(url: string, request?: Request) {
  const token = (await cookies()).get("token")?.value;

  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401 });
  }

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  const data = await res.json();
  // Compress large JSON payloads when the caller passes the incoming
  // request (Next.js does not compress route-handler responses).
  if (request) return gzipJson(request, data, res.status);
  return NextResponse.json(data, { status: res.status });
}

export { withAuthFetch };
