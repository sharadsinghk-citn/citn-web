// C:\CITN\CITN WEB APP\frontend\src\app\api\fees\pending\route.ts
import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { gzipJson } from "@/lib/gzipJson";

const BACKEND = process.env.BACKEND_URL!;

export async function GET(request: NextRequest) {
  const token = (await cookies()).get("token")?.value;
  const res = await fetch(`${BACKEND}/api/fees/pending`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  return gzipJson(request, await res.json(), res.status);
}
