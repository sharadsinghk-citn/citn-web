import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL!;

// GET all teachers
export async function GET() {
  try {
    const token = (await cookies()).get("token")?.value;
    
    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" }, 
        { status: 401 }
      );
    }

    const res = await fetch(`${BACKEND_URL}/api/admin/employees`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      cache: "no-store",
    });

    const data = await res.json();
    
    // Filter for teachers only (EmployeeTypeId === 2)
    const teachers = data.filter((emp: any) => emp.EmployeeTypeId === 2);
    
    return NextResponse.json(teachers, { status: res.status });
  } catch (error) {
    console.error("Error fetching teachers:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}

// POST - Add new teacher
export async function POST(req: Request) {
  try {
    const token = (await cookies()).get("token")?.value;
    
    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json();

    const res = await fetch(`${BACKEND_URL}/api/admin/employees`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error("Error adding teacher:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}