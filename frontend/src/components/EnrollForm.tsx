"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";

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
    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <Card className="p-10 rounded-3xl text-center">
        <h2 className="text-2xl font-bold mb-3">🎉 Enrollment Received</h2>
        <p className="text-neutral-600">
          Our team will contact you shortly with further details.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-8 rounded-3xl">
      <h2 className="text-2xl font-bold mb-6">Enroll Now</h2>

      <div className="grid md:grid-cols-2 gap-4">
        <input
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder="Full Name *"
          className="px-4 py-3 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500"
        />

        <input
          name="phone"
          value={form.phone}
          onChange={handleChange}
          placeholder="Phone Number *"
          className="px-4 py-3 rounded-xl border focus:outline-none focus:ring-2 focus:ring-amber-500"
        />

        <input
          name="email"
          value={form.email}
          onChange={handleChange}
          placeholder="Email Address"
          className="px-4 py-3 rounded-xl border md:col-span-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
        />

        <textarea
          name="message"
          value={form.message}
          onChange={handleChange}
          placeholder="Message (optional)"
          rows={4}
          className="px-4 py-3 rounded-xl border md:col-span-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>

      {error && (
        <p className="text-red-500 text-sm mt-4">{error}</p>
      )}

      <button
        onClick={submit}
        disabled={loading}
        className="mt-6 w-full px-8 py-3 rounded-xl bg-amber-500 text-white font-semibold disabled:opacity-60"
      >
        {loading ? "Submitting..." : "Submit Enrollment"}
      </button>
    </Card>
  );
}
