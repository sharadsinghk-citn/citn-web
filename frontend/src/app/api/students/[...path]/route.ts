import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { gzipJson } from "@/lib/gzipJson";

const BACKEND_URL = process.env.BACKEND_URL!;

/* ================= HELPER ================= */
async function proxyRequest(
  method: string,
  req: Request,
  path: string[]
) {
  try {
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    // 🔐 SAFETY: ensure path always exists
    const safePath = Array.isArray(path) ? path : [];

    const url = `${BACKEND_URL}/api/students/${safePath.join("/")}`;

    const headers: HeadersInit = {
      Authorization: `Bearer ${token}`,
    };

    let body: any = undefined;

    if (method !== "GET" && method !== "HEAD") {
      const contentType = req.headers.get("content-type");

      if (contentType?.includes("application/json")) {
        body = JSON.stringify(await req.json());
        headers["Content-Type"] = "application/json";
      } else {
        body = await req.arrayBuffer();
      }
    }

    const res = await fetch(url, {
      method,
      headers,
      body,
      cache: "no-store",
    });

    // 🔥 handle non-JSON backend responses safely
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      console.error("Non-JSON backend response:", text);
      return NextResponse.json(
        { message: "Invalid backend response" },
        { status: 500 }
      );
    }

    return gzipJson(req, data, res.status);
  } catch (err) {
    console.error("Student API Proxy Error:", err);
    return NextResponse.json(
      { message: "Server error" },
      { status: 500 }
    );
  }
}

/* ================= METHODS ================= */

export async function GET(
  req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params; // ✅ FIX
  return proxyRequest("GET", req, path);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  return proxyRequest("POST", req, path);
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  return proxyRequest("PUT", req, path);
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  return proxyRequest("DELETE", req, path);
}
