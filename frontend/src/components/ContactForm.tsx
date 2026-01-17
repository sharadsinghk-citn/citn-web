"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";

type ContactPurpose = "general" | "counselling" | "admission" | "feedback";

export default function ContactForm({
  courseId,
  purpose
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

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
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
          body: JSON.stringify(form),
        }
      );

      if (!res.ok) {
        throw new Error("Failed to submit form");
      }

      setSuccess(true);
setForm({ 
  name: "", 
  phone: "", 
  email: "", 
  message: "", 
  courseId: "1"
});

    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
      >
        <Card className="p-10 rounded-3xl text-center border border-[#f59e0b]/20 bg-gradient-to-br from-white to-amber-50 shadow-xl">
          <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-green-100 to-green-200 rounded-full flex items-center justify-center">
            <svg className="w-10 h-10 text-green-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold mb-3 text-gray-900">Thank You!</h2>
      
          <p className="text-sm text-gray-500">
            Our team will contact you within 24 hours at {form.phone || "your phone number"}.
          </p>
          <button
            onClick={() => setSuccess(false)}
            className="mt-6 px-6 py-2 rounded-lg border border-[#f59e0b] text-[#f59e0b] hover:bg-[#fef3c7] transition-colors"
          >
            Send Another Message
          </button>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <Card className="p-8 rounded-3xl border border-[#f59e0b]/20 bg-gradient-to-br from-white to-amber-50 shadow-xl">
        <div className="text-center mb-8">
          <div className="w-14 h-14 mx-auto mb-4 bg-gradient-to-br from-amber-100 to-amber-200 rounded-2xl flex items-center justify-center">
            <svg className="w-7 h-7 text-amber-600" fill="currentColor" viewBox="0 0 20 20">
              <path d="M2.003 5.884L10 9.882l7.997-3.998A2 2 0 0016 4H4a2 2 0 00-1.997 1.884z" />
              <path d="M18 8.118l-8 4-8-4V14a2 2 0 002 2h12a2 2 0 002-2V8.118z" />
            </svg>
          </div>
          <p className="text-gray-600 mt-2">
            Fill out the form below and we'll get back to you soon.
          </p>
        </div>

        <div className="space-y-5">
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="Full Name *"
            className="w-full px-4 py-3.5 rounded-xl border border-gray-300 focus:border-[#f59e0b] focus:outline-none focus:ring-2 focus:ring-amber-500/20 bg-white/50 text-gray-900 placeholder-gray-500 transition-all duration-300"
          />

          <input
            name="phone"
            value={form.phone}
            onChange={handleChange}
            placeholder="Phone Number *"
            className="w-full px-4 py-3.5 rounded-xl border border-gray-300 focus:border-[#f59e0b] focus:outline-none focus:ring-2 focus:ring-amber-500/20 bg-white/50 text-gray-900 placeholder-gray-500 transition-all duration-300"
          />

          <input
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder="Email Address"
            className="w-full px-4 py-3.5 rounded-xl border border-gray-300 focus:border-[#f59e0b] focus:outline-none focus:ring-2 focus:ring-amber-500/20 bg-white/50 text-gray-900 placeholder-gray-500 transition-all duration-300"
          />

         
          <textarea
            name="message"
            value={form.message}
            onChange={handleChange}
            placeholder="Your message..."
            rows={4}
            className="w-full px-4 py-3.5 rounded-xl border border-gray-300 focus:border-[#f59e0b] focus:outline-none focus:ring-2 focus:ring-amber-500/20 bg-white/50 text-gray-900 placeholder-gray-500 resize-none transition-all duration-300"
          />

          {courseId && (
            <input type="hidden" name="courseId" value={courseId} />
          )}
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm"
          >
            ⚠️ {error}
          </motion.div>
        )}

        <button
          onClick={submit}
          disabled={loading}
          className="mt-8 w-full px-8 py-4 rounded-xl bg-gradient-to-r from-[#f59e0b] to-amber-500 text-white font-semibold disabled:opacity-60 hover:from-[#d97706] hover:to-amber-600 active:scale-[0.98] transition-all duration-300 shadow-lg hover:shadow-xl relative overflow-hidden group"
        >
          <span className="relative z-10">
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              </span>
            )}
          </span>
          <span className="absolute inset-0 bg-gradient-to-r from-amber-600 to-[#d97706] opacity-0 group-hover:opacity-100 transition-opacity duration-300"></span>
        </button>

        <p className="mt-4 text-center text-sm text-gray-500">
          We respect your privacy. Your information is secure with us.
        </p>
      </Card>
    </motion.div>
  );
}