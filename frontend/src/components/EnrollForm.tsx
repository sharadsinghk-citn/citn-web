"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { CheckCircle2 } from "lucide-react";

export default function EnrollForm({ courseId }: { courseId: string }) {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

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
          body: JSON.stringify({
            courseId,
            name: form.name,
            phone: form.phone,
            email: form.email,
            message: form.message,
          }),
        }
      );

      if (!res.ok) {
        throw new Error("Failed to submit enrollment");
      }

      setSuccess(true);
      setForm({ name: "", phone: "", email: "", message: "" });
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Card className="rounded-3xl p-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2 className="mb-3 text-2xl font-bold text-ink">Enrollment received</h2>
        <p className="text-stone-600">
          Our team will contact you shortly with further details.
        </p>
      </Card>
    );
  }

  return (
    <Card className="rounded-3xl p-8">
      <h2 className="mb-6 text-2xl font-bold text-ink">Enroll now</h2>

      <div className="grid gap-4 md:grid-cols-2">
        <input
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder="Full name *"
          className="rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100"
        />
        <input
          name="phone"
          value={form.phone}
          onChange={handleChange}
          placeholder="Phone number *"
          className="rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100"
        />
        <input
          name="email"
          value={form.email}
          onChange={handleChange}
          placeholder="Email address"
          className="rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100 md:col-span-2"
        />
        <textarea
          name="message"
          value={form.message}
          onChange={handleChange}
          placeholder="Message (optional)"
          rows={4}
          className="resize-none rounded-xl border border-border px-4 py-3 text-sm outline-none focus:border-amber-400 focus:ring-4 focus:ring-amber-100 md:col-span-2"
        />
      </div>

      {error && <p className="mt-4 text-sm text-red-500">{error}</p>}

      <button
        onClick={submit}
        disabled={loading}
        className="mt-6 w-full rounded-xl bg-amber-500 py-3 font-semibold text-ink disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit enrollment"}
      </button>
    </Card>
  );
}
