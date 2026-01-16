import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  process.env.BACKEND_URL ||
  "http://localhost:5000";

type BackendFetchOptions = RequestInit & {
  json?: boolean; // auto-parse JSON
};

export async function backendFetch(
  path: string,
  options: BackendFetchOptions = {}
) {
  const token = (await cookies()).get("token")?.value;

  if (!token) {
    return NextResponse.json(
      { message: "Unauthorized" },
      { status: 401 }
    );
  }

  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
    cache: "no-store",
  });

  if (options.json === false) {
    return res;
  }

  const contentType = res.headers.get("content-type");
  const text = await res.text();

  if (!contentType?.includes("application/json")) {
    return NextResponse.json(
      { message: "Invalid backend response", raw: text.slice(0, 200) },
      { status: res.status }
    );
  }

  return NextResponse.json(JSON.parse(text), {
    status: res.status,
  });
}
