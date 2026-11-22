// C:\CITN\CITN WEB APP\frontend\src\app\api\admin\table\[table]\route.ts
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  process.env.BACKEND_URL ||
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  "http://localhost:5000";

/* =========================
   Helper
========================= */

async function getAuthToken(req: NextRequest) {
  const raw =
    req.headers.get("authorization") ||
    (await cookies()).get("token")?.value ||
    "";
  if (!raw) return "";
  return raw.startsWith("Bearer ") ? raw : `Bearer ${raw}`;
}

/* =========================
   GET
========================= */

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ table: string }> }
) {
  try {
    const { table } = await context.params;
    const token = await getAuthToken(request);

    const query = request.nextUrl.searchParams.toString();
    const url = `${API_BASE_URL}/api/admin/table/${table}${
      query ? `?${query}` : ""
    }`;

    const response = await fetch(url, {
      headers: {
        Authorization: token,
      },
      cache: "no-store",
    });

    const contentType = response.headers.get("content-type");
    const data =
      contentType?.includes("application/json")
        ? await response.json()
        : await response.text();

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Admin proxy GET error:", error);
    return NextResponse.json(
      { message: "Admin proxy error" },
      { status: 500 }
    );
  }
}

/* =========================
   POST
========================= */

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ table: string }> }
) {
  try {
    const { table } = await context.params;
    const token = await getAuthToken(request);
    const body = await request.json();

    const url = `${API_BASE_URL}/api/admin/${table}`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: token,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Admin proxy POST error:", error);
    return NextResponse.json(
      { message: "Admin proxy error" },
      { status: 500 }
    );
  }
}

/* =========================
   PUT
========================= */

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ table: string }> }
) {
  try {
    const { table } = await context.params;
    const token = await getAuthToken(request);
    const body = await request.json();

    const url = `${API_BASE_URL}/api/admin/${table}`;

    const response = await fetch(url, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: token,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Admin proxy PUT error:", error);
    return NextResponse.json(
      { message: "Admin proxy error" },
      { status: 500 }
    );
  }
}

/* =========================
   DELETE
========================= */

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ table: string }> }
) {
  try {
    const { table } = await context.params;
    const token = await getAuthToken(request);

    const url = `${API_BASE_URL}/api/admin/${table}`;

    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: token,
      },
    });

    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Admin proxy DELETE error:", error);
    return NextResponse.json(
      { message: "Admin proxy error" },
      { status: 500 }
    );
  }
}
