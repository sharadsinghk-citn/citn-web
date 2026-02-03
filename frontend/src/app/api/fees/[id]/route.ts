import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";

const BACKEND = process.env.BACKEND_URL!;

/* ================= DELETE ================= */
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params; // ✅ FIX

    const res = await fetch(`${BACKEND}/api/fees/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await res.json();

    return NextResponse.json(data, { status: res.status });

  } catch (err) {
    console.error("Delete fee error:", err);

    return NextResponse.json(
      { message: "Failed to delete fee payment" },
      { status: 500 }
    );
  }
}


/* ================= UPDATE (PUT) ================= */
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    const { id } = await context.params; // ✅ FIX

    const res = await fetch(`${BACKEND}/api/fees/${id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await res.json();

    return NextResponse.json(data, { status: res.status });

  } catch (err) {
    console.error("Update fee error:", err);

    return NextResponse.json(
      { message: "Failed to update fee payment" },
      { status: 500 }
    );
  }
}
