import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL!;

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";

    let body: BodyInit | null = null;
    let headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
    };

    if (contentType.includes("application/json")) {
      const json = await req.json();
      body = JSON.stringify(json);
      headers["Content-Type"] = "application/json";
    } else if (contentType.includes("multipart/form-data")) {
      body = await req.formData();
    } else {
      return NextResponse.json(
        { message: "Unsupported content type" },
        { status: 400 }
      );
    }

    const res = await fetch(
      `${BACKEND_URL}/api/admin/employee/${id}`,
      {
        method: "PUT",
        headers,
        body,
      }
    );

    // 🔥 SAFE RESPONSE HANDLING
    const text = await res.text();

    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      console.error("❌ Backend returned HTML / non-JSON:", text);
      return NextResponse.json(
        { message: "Backend error", details: text.slice(0, 200) },
        { status: res.status }
      );
    }

    return NextResponse.json(data, { status: res.status });

  } catch (err) {
    console.error("Error updating teacher:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}


// DELETE - Remove teacher
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const token = (await cookies()).get("token")?.value;
    
    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const res = await fetch(`${BACKEND_URL}/api/admin/employees/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("Error deleting teacher:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

/* ================= GET TEACHER BY ID ================= */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const token = (await cookies()).get("token")?.value;
    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const res = await fetch(`${BACKEND_URL}/api/admin/employee/${id}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    /* ===== READ AS TEXT FIRST (SAFE) ===== */
    const text = await res.text();

    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      console.error("❌ Backend returned non-JSON:\n", text.slice(0, 200));
      return NextResponse.json(
        { message: "Invalid response from backend" },
        { status: 500 }
      );
    }

    /* ===== IMAGE PATH NORMALIZATION ===== */
    const normalizePath = (path?: string) => {
      if (!path) return null;
      if (path.startsWith("~/")) {
        return `${BACKEND_URL}/${path.replace("~/", "")}`;
      }
      if (path.startsWith("http")) return path;
      return `${BACKEND_URL}/${path}`;
    };

    if (data.ProfileImage) {
      data.ProfileImage = normalizePath(data.ProfileImage);
    }

    if (data.DocumentImage) {
      data.DocumentImage = normalizePath(data.DocumentImage);
    }

    return NextResponse.json(data, { status: res.status });

  } catch (error) {
    console.error("❌ Error fetching teacher:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}