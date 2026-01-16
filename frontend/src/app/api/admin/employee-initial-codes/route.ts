import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL!;

export async function GET() {
  try {
    const token = (await cookies()).get("token")?.value;

    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const res = await fetch(
      `${BACKEND_URL}/api/admin/employee-initial-codes`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Initial code fetch failed:", error);

    // 🧯 Fallback (safe default)
    return NextResponse.json(
      [
        { EmpInitialCodeId: 1, EmpInitialCode: "EMP" },
        { EmpInitialCodeId: 2, EmpInitialCode: "TCH" },
        { EmpInitialCodeId: 3, EmpInitialCode: "ADM" },
        { EmpInitialCodeId: 4, EmpInitialCode: "STA" },
      ],
      { status: 200 }
    );
  }
}
