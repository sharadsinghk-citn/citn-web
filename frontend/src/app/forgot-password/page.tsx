"use client";

import { useRouter } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";

export default function ForgotPasswordPage() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white border border-neutral-200 rounded-2xl shadow-lg p-8 text-center"
      >
        <div className="mx-auto mb-4 h-14 w-14 rounded-full bg-amber-100 flex items-center justify-center">
          <ShieldCheck className="text-amber-600 w-7 h-7" />
        </div>

        <h1 className="text-xl font-semibold text-neutral-900">
          Password Assistance
        </h1>

        <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
          For security reasons, password updates are handled exclusively by the
          system administration.
        </p>

        <p className="mt-2 text-sm text-neutral-600">
          Please contact CITN administrator to reset or update your
          account password.
        </p>

        <button
          onClick={() => router.push("/login")}
          className="mt-6 w-full py-3 rounded-xl bg-amber-500 text-white font-semibold hover:bg-amber-600"
        >
          Back to Login
        </button>

        <div className="mt-6 text-xs text-neutral-500 flex items-center justify-center gap-1">
          <Lock className="w-3 h-3" />
          Account security is centrally managed
        </div>
      </motion.div>
    </div>
  );
}
