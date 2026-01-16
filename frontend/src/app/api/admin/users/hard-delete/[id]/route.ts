import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL!;

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  const token = (await cookies()).get("token")?.value;

  const res = await fetch(
    `${BACKEND_URL}/api/admin/users/hard-delete/${params.id}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }
  );

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}
