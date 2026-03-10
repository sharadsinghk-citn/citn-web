import { cookies } from "next/headers";

const BACKEND_URL = process.env.BACKEND_URL!;

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const token = (await cookies()).get("token")?.value;

  if (!token) {
    return new Response("Unauthorized", { status: 401 });
  }

  // get query params (sections)
  const { searchParams } = new URL(req.url);
  const sections = searchParams.get("sections") || "all";

  const res = await fetch(
    `${BACKEND_URL}/api/admin/student-report/${id}?sections=${sections}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!res.ok) {
    return new Response("Failed to generate PDF", { status: 500 });
  }

  const pdfBuffer = await res.arrayBuffer();

  return new Response(pdfBuffer, {
    headers: {
      "Content-Type": "application/pdf",

      // IMPORTANT: inline instead of attachment
      "Content-Disposition": `inline; filename=student-report-${id}.pdf`,
    },
  });
}