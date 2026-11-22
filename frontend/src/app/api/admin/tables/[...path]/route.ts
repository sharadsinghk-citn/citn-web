//C:\CITN\CITN WEB APP\frontend\src\app\api\admin\tables\[...path]\route.ts

import { NextRequest, NextResponse } from "next/server";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  "http://localhost:5000";

/* =========================
   🔐 TOKEN NORMALIZER
========================= */
function getAuthHeader(request: NextRequest): Record<string, string> {
  const rawToken =
    request.headers.get("authorization") ||
    request.cookies.get("token")?.value;

  if (!rawToken) return {};

  const token = rawToken.startsWith("Bearer ")
    ? rawToken
    : `Bearer ${rawToken}`;

  return { Authorization: token };
}

/* =========================
   GET
========================= */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const path = (await params).path.join("/");
    const query = request.nextUrl.searchParams.toString();

    const url = `${API_BASE_URL}/api/admin/tables/${path}${
      query ? `?${query}` : ""
    }`;

    const response = await fetch(url, {
      headers: {
        ...getAuthHeader(request),
      },
      cache: "no-store",
    });

    const contentType = response.headers.get("content-type");
if (!response.ok) {
  let message = "Upstream API request failed";

  try {
    const contentType = response.headers.get("content-type");
    if (contentType?.includes("application/json")) {
      const error = await response.json();
      message = error.message || message;
    }
  } catch {}

  return NextResponse.json({ message }, { status: response.status });
}


    return NextResponse.json(await response.json());
  } catch (err) {
    console.error("Proxy GET error:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

/* =========================
   POST
========================= */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const path = (await params).path.join("/");
    const body = await request.json();

    const url = `${API_BASE_URL}/api/admin/tables/${path}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(request),
      },
      body: JSON.stringify(body),
    });

    const contentType = response.headers.get("content-type");

    if (!response.ok) {
      let message = "Request failed";
      if (contentType?.includes("application/json")) {
        const err = await response.json().catch(() => ({}));
        message = err.message || message;
      }
      return NextResponse.json({ message }, { status: response.status });
    }

    return NextResponse.json(await response.json());
  } catch (err) {
    console.error("Proxy POST error:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

/* =========================
   PUT
========================= */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const path = (await params).path.join("/");
    const body = await request.json();

    const url = `${API_BASE_URL}/api/admin/tables/${path}`;

    const response = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeader(request),
      },
      body: JSON.stringify(body),
    });

    const contentType = response.headers.get("content-type");

    if (!response.ok) {
      let message = "Request failed";
      if (contentType?.includes("application/json")) {
        const err = await response.json().catch(() => ({}));
        message = err.message || message;
      }
      return NextResponse.json({ message }, { status: response.status });
    }

    return NextResponse.json(await response.json());
  } catch (err) {
    console.error("Proxy PUT error:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

/* =========================
   DELETE
========================= */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const path = (await params).path.join("/");

    const url = `${API_BASE_URL}/api/admin/tables/${path}`;

    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        ...getAuthHeader(request),
      },
    });

    const contentType = response.headers.get("content-type");

    if (!response.ok) {
      let message = "Request failed";
      if (contentType?.includes("application/json")) {
        const err = await response.json().catch(() => ({}));
        message = err.message || message;
      }
      return NextResponse.json({ message }, { status: response.status });
    }

    return NextResponse.json(await response.json());
  } catch (err) {
    console.error("Proxy DELETE error:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
