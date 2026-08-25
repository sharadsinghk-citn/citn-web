"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle, ChevronRight, Clock, X } from "lucide-react";
import { coursePosterUrl, formatFee, type PublicCourse } from "@/lib/theme";
import Reveal from "@/components/motion/Reveal";

export default function CourseDetailsPage() {
  const params = useParams();
  const courseId = Array.isArray(params.id) ? params.id[0] : params.id ?? "";
  const searchParams = useSearchParams();
  const showEnroll = searchParams.get("enroll");
  const router = useRouter();
  const [course, setCourse] = useState<PublicCourse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/public/onweb")
      .then((res) => res.json())
      .then((data) => {
        const list: PublicCourse[] = Array.isArray(data) ? data : [];
        const found =
          list.find((item) => String(item.CourseId) === String(courseId)) ||
          null;
        setCourse(found);
      })
      .catch(() => setCourse(null))
      .finally(() => setLoading(false));
  }, [courseId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fafafa]">
        <div className="h-10 w-10 animate-spin border-2 border-orange-500 border-t-transparent" />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#fafafa] px-5 pt-24 text-center">
        <h1 className="text-2xl font-semibold text-neutral-950">Course not found</h1>
        <p className="mt-2 text-sm text-neutral-500">
          This program may have been updated. Browse the live catalog instead.
        </p>
        <button onClick={() => router.push("/courses")} className="btn-primary mt-6">
          Browse courses
        </button>
      </div>
    );
  }

  return (
    <>
      <main className="bg-[#fafafa] pb-20 pt-28">
        <div className="page-wrap">
          <button
            onClick={() => router.push("/courses")}
            className="mb-8 inline-flex items-center text-sm text-neutral-500 hover:text-neutral-950"
          >
            <ChevronRight className="mr-1 h-4 w-4 rotate-180" />
            Back to courses
          </button>

          <div className="grid gap-10 lg:grid-cols-2">
            <Reveal>
              <div className="overflow-hidden border border-neutral-200 bg-white">
                <img
                  src={coursePosterUrl(course.CoursePoster)}
                  alt={course.CourseName}
                  className="h-[280px] w-full object-cover md:h-[380px]"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/logo2.png";
                  }}
                />
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <p className="eyebrow">Enrolling now</p>
              <h1 className="mt-3 display-title">
                {course.CourseName}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-neutral-500">
                {course.CourseDescription ||
                  "A classroom program at CITN designed to build practical, job-ready skills."}
              </p>

              <div className="mt-6 flex flex-wrap gap-3 text-sm text-neutral-600">
                {course.CourseDuration && (
                  <span className="inline-flex items-center gap-1.5 border border-neutral-200 bg-white px-3 py-1.5">
                    <Clock size={14} />
                    {course.CourseDuration}
                  </span>
                )}
                <span className="border border-neutral-200 bg-white px-3 py-1.5">
                  Offline classroom
                </span>
              </div>

              <div className="mt-8 border border-neutral-200 bg-white p-6">
                <p className="text-sm text-neutral-500">Course fee</p>
                <p className="mt-1 text-3xl font-semibold text-neutral-950">
                  {formatFee(course.CourseFees)}
                </p>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  onClick={() => router.push(`?enroll=true`)}
                  className="btn-primary"
                >
                  Enroll now
                </button>
                <button
                  onClick={() => router.push("/contact")}
                  className="btn-outline"
                >
                  Ask a counsellor
                </button>
              </div>
            </Reveal>
          </div>
        </div>
      </main>

      <AnimatePresence>
        {showEnroll && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => router.push(`/courses/${courseId}`)}
              className="fixed inset-0 z-50 bg-black/40"
            />
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div
                className="w-full max-w-lg border border-neutral-200 bg-white shadow-[8px_8px_0_0_#171717]"
                onClick={(e) => e.stopPropagation()}
              >
                <EnrollForm
                  courseId={courseId}
                  courseName={course.CourseName}
                  onClose={() => router.push(`/courses/${courseId}`)}
                />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function EnrollForm({
  courseId,
  courseName,
  onClose,
}: {
  courseId: string;
  courseName?: string;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    message: "",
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
    if (!/^\d{10}$/.test(form.phone)) {
      setError("Please enter a valid 10-digit phone number");
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/enrollments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ courseId, ...form }),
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

  return (
    <div>
      <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-950">Enroll now</h2>
          <p className="text-xs text-neutral-500">{courseName}</p>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-neutral-100">
          <X size={18} />
        </button>
      </div>

      {success ? (
        <div className="p-8 text-center">
          <CheckCircle className="mx-auto h-10 w-10 text-emerald-600" />
          <h3 className="mt-4 text-xl font-semibold">Enrollment received</h3>
          <p className="mt-2 text-sm text-neutral-500">
            Our team will contact you within 24 hours.
          </p>
          <button onClick={onClose} className="btn-primary mt-6">
            Close
          </button>
        </div>
      ) : (
        <div className="space-y-3 p-5">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Full name *"
            className="w-full border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
          />
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="10-digit mobile *"
            className="w-full border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
          />
          <input
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Email (optional)"
            className="w-full border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
          />
          <textarea
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="Message (optional)"
            rows={3}
            className="w-full resize-none border border-neutral-200 px-4 py-3 text-sm outline-none focus:border-orange-400"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            onClick={submit}
            disabled={loading}
            className="btn-primary w-full disabled:opacity-60"
          >
            {loading ? "Submitting..." : "Submit enrollment"}
          </button>
        </div>
      )}
    </div>
  );
}
