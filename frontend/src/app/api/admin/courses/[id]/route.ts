import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL!;

/* ================= DELETE COURSE ================= */
export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const token = (await cookies()).get("token")?.value;
  if (!token) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const res = await fetch(`${BACKEND_URL}/api/admin/courses/${id}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

/* ================= UPDATE COURSE ================= */
export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const token = (await cookies()).get("token")?.value;
  if (!token) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();

  const res = await fetch(`${BACKEND_URL}/api/admin/courses/${id}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      // ❌ Content-Type mat set karna (FormData)
    },
    body: formData,
  });

  const data = await res.json();
  return NextResponse.json(data, { status: res.status });
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const token = (await cookies()).get("token")?.value;

  if (!token) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const fetchJsonSafe = async (res: Response, label: string) => {
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      console.error(`❌ ${label} returned non-JSON:\n`, text.slice(0, 200));
      return [];
    }
  };

  /* ================= PARALLEL FETCH ================= */
  const [
    coursesRes,
    resourcesRes,
    assignmentsRes,
    studentsRes,
    teacherRes,
  ] = await Promise.all([
    fetch(`${BACKEND_URL}/api/admin/courses`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    fetch(`${BACKEND_URL}/api/teacher/resources/course/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    fetch(`${BACKEND_URL}/api/teacher/assignments/course/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    fetch(`${BACKEND_URL}/api/admin/courses/${id}/students`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    // ✅ NEW: FETCH TEACHER FOR COURSE
    fetch(`${BACKEND_URL}/api/admin/course/${id}/teacher`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
  ]);

  const courses = await fetchJsonSafe(coursesRes, "courses");
  const resources = await fetchJsonSafe(resourcesRes, "resources");
  const assignments = await fetchJsonSafe(assignmentsRes, "assignments");
  const students = await fetchJsonSafe(studentsRes, "students");
  const teacher = await fetchJsonSafe(teacherRes, "teacher");

  const course = courses.find((c: any) => c.CourseId == id);

  return NextResponse.json({
    course,
    resources,
    assignments,
    students,
    teacher: teacher || null, // ✅ NOW REAL DATA
  });
}
