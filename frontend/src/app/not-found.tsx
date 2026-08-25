"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function NotFoundPage() {
  useEffect(() => {
    document.body.setAttribute("data-not-found", "true");
    return () => document.body.removeAttribute("data-not-found");
  }, []);

  return (
    <main className="flex min-h-[80vh] items-center bg-[#fafafa] pt-24">
      <div className="page-wrap py-16 text-center">
        <p className="text-6xl font-semibold text-neutral-950">404</p>
        <h1 className="mt-4 text-2xl font-semibold text-neutral-950">
          Page not found
        </h1>
        <p className="mx-auto mt-3 max-w-md text-neutral-500">
          The page you were looking for is not available. Head home or talk to
          admissions.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/" className="btn-primary">
            Back to home
          </Link>
          <Link href="/contact" className="btn-outline">
            Contact
          </Link>
        </div>
      </div>
    </main>
  );
}
