"use client";

import { useRouter } from "next/navigation";

export default function ForgotPasswordPage() {
  const router = useRouter();

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fafafa] px-5 pt-24">
      <div className="w-full max-w-md border border-neutral-200 bg-white p-8 text-center shadow-[8px_8px_0_0_#171717]">
        <h1 className="text-xl font-semibold text-neutral-950">
          Password assistance
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-neutral-500">
          Password updates are handled by the CITN administrator. Call
          +91 99110 11767 for help.
        </p>
        <button onClick={() => router.push("/login")} className="btn-primary mt-6 w-full">
          Back to login
        </button>
      </div>
    </main>
  );
}
