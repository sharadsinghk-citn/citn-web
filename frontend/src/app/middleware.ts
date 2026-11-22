import { NextRequest, NextResponse } from "next/server";
import  jwt  from "jsonwebtoken";

const PROTECTED_ROUTES = [
  { path: "/admin", role: "admin" },
  { path: "/teacher", role: "teacher" },
  { path: "/student", role: "student" },
];

export function middleware(req: NextRequest) {
  const token = req.cookies.get("token")?.value;
  const pathname = req.nextUrl.pathname;

  const matched = PROTECTED_ROUTES.find(r =>
    pathname.startsWith(r.path)
  );

  if (!matched) return NextResponse.next();

  if (!token) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  try {
    const decoded: any = jwt.verify(
      token,
      process.env.JWT_SECRET!
    );

    if (
      decoded.role !== matched.role &&
      !(matched.role === "teacher" && decoded.role === "admin")
    ) {
      return NextResponse.redirect(new URL("/", req.url));
    }

    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", req.url));
  }
}

export const config = {
  matcher: ["/admin/:path*", "/teacher/:path*", "/student/:path*"],
};
