"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

export default function ContactForm({
  courseId,
}: {
  courseId?: string;
  purpose?: string;
}) {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
    courseId: courseId || "0",
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setError("");
    if (!form.name || !form.phone) {
      setError("Name and phone number are required");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/enrollments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );
      if (!res.ok) throw new Error("Failed");
      setSuccess(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="border border-neutral-200 bg-neutral-50 px-5 py-10 text-center">
        <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
        <h3 className="mt-3 font-semibold text-neutral-950">Message sent</h3>
        <p className="mt-1 text-sm text-neutral-500">
          Our team will contact you within one business day.
        </p>
        <button
          onClick={() => setSuccess(false)}
          className="mt-4 text-sm font-semibold text-orange-700"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <input
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        placeholder="Full name *"
        className="w-full rounded-md border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
      />
      <input
        value={form.phone}
        onChange={(e) => setForm({ ...form, phone: e.target.value })}
        placeholder="Phone number *"
        className="w-full rounded-md border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
      />
      <input
        value={form.email}
        onChange={(e) => setForm({ ...form, email: e.target.value })}
        placeholder="Email address"
        className="w-full rounded-md border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
      />
      <textarea
        value={form.message}
        onChange={(e) => setForm({ ...form, message: e.target.value })}
        placeholder="How can we help?"
        rows={4}
        className="w-full resize-none rounded-md border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        onClick={submit}
        disabled={loading}
        className="btn-primary w-full disabled:opacity-60"
      >
        {loading ? "Sending..." : "Send message"}
      </button>
    </div>
  );
}
