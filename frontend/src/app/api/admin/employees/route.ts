// frontend/src/app/api/admin/employees/route.ts
import { withAuthFetch } from "@/utils/utils";

export async function GET() {
  return withAuthFetch(
    `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/admin/employees`
  );
}
