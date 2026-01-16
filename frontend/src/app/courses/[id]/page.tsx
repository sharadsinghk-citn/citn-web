"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Clock, MapPin, Users, Calendar, CheckCircle, X, ChevronRight, BookOpen } from "lucide-react";

const THEME = "#f59e0b";

export default function CourseDetailsPage() {
  const params = useParams();
  const courseId = Array.isArray(params.id) ? params.id[0] : params.id;
  const searchParams = useSearchParams();
  const showEnroll = searchParams.get("enroll");
  const router = useRouter();
  const [course, setCourse] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/public/courses/${courseId}`)
      .then(res => res.json())
      .then(data => {
        setCourse(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [courseId]);

  const closeModal = () => {
    router.push(`/courses/${courseId}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-neutral-50 to-white flex items-center justify-center">
        <div className="w-16 h-16 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-neutral-50 to-white flex flex-col items-center justify-center">
        <h1 className="text-2xl font-bold text-neutral-900 mb-4">Course not found</h1>
        <button 
          onClick={() => router.push("/courses")}
          className="px-6 py-3 rounded-xl font-semibold text-white"
          style={{ background: THEME }}
        >
          Browse All Courses
        </button>
      </div>
    );
  }

  return (
    <>
      <section className="py-16 mt-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-neutral-50 to-white">
        <div className="max-w-7xl mx-auto">
          {/* Breadcrumb */}
          <div className="mb-8">
            <button
              onClick={() => router.push("/courses")}
              className="inline-flex items-center text-neutral-600 hover:text-neutral-900 transition-colors"
            >
              <ChevronRight className="w-5 h-5 rotate-180 mr-1" />
              Back to Courses
            </button>
          </div>

          {/* HERO SECTION */}
          <div className="grid lg:grid-cols-2 gap-12 mb-20">
            {/* Image Section */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="relative"
            >
              <div className="relative overflow-hidden rounded-3xl shadow-2xl">
                <img
                  src={`${process.env.NEXT_PUBLIC_API_URL}/images/courses/${course.CoursePoster || "placeholder.png"}`}
                  alt={course.CourseName}
                  className="w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
              </div>

           {/* COURSE HIGHLIGHTS + OFFLINE DETAILS */}
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ delay: 0.3 }}
  className="hidden sm:block mt-12 -mb-20"
>

  <Card className="rounded-3xl overflow-hidden border-0 shadow-lg">
    <div className="p-8 md:p-10">

      {/* Header */}
      <div className="flex items-center gap-3 mb-10">
        <div
          className="p-3 rounded-2xl"
          style={{ background: `${THEME}15` }}
        >
          <MapPin className="w-6 h-6" style={{ color: THEME }} />
        </div>
        <h2 className="text-3xl font-bold text-neutral-900">
          Course & Offline Class Details
        </h2>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-4 mb-12">
        <div className="bg-white p-4 rounded-2xl border text-center">
          <Clock className="w-5 h-5 mx-auto mb-2" style={{ color: THEME }} />
          <p className="text-sm text-neutral-600">Duration</p>
          <p className="font-semibold text-neutral-900">
            {course.CourseDuration}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border text-center">
          <BookOpen className="w-5 h-5 mx-auto mb-2" style={{ color: THEME }} />
          <p className="text-sm text-neutral-600">Mode</p>
          <p className="font-semibold text-neutral-900">
            Offline
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border text-center">
          <Calendar className="w-5 h-5 mx-auto mb-2" style={{ color: THEME }} />
          <p className="text-sm text-neutral-600">Next Batch</p>
          <p className="font-semibold text-neutral-900">
            Coming Soon
          </p>
        </div>
      </div>

      {/* Divider */}
      <div className="h-px bg-neutral-200 mb-10" />

      {/* Offline Class Details */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
      

        <div className="bg-white p-6 rounded-2xl border">
          <div className="flex items-center gap-3 mb-4">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: `${THEME}15` }}
            >
              <Users className="w-5 h-5" style={{ color: THEME }} />
            </div>
            <h3 className="font-semibold text-neutral-900">Faculty</h3>
          </div>
          <p className="text-neutral-700">Industry Experts</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border">
          <div className="flex items-center gap-3 mb-4">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: `${THEME}15` }}
            >
              <Calendar className="w-5 h-5" style={{ color: THEME }} />
            </div>
            <h3 className="font-semibold text-neutral-900">Batch Size</h3>
          </div>
          <p className="text-neutral-700">Limited Seats</p>
        </div>

        <div className="bg-white p-6 rounded-2xl border">
          <div className="flex items-center gap-3 mb-4">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: `${THEME}15` }}
            >
              <BookOpen className="w-5 h-5" style={{ color: THEME }} />
            </div>
            <h3 className="font-semibold text-neutral-900">Learning Type</h3>
          </div>
          <p className="text-neutral-700">Hands-on + Projects</p>
        </div>
      </div>
    </div>
  </Card>
</motion.div>
            </motion.div>

            {/* Details Section */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="space-y-8"
            >
              {/* Course Title */}
              <div>
                <span 
                  className="inline-block px-4 py-2 rounded-full text-sm font-semibold mb-4"
                  style={{ background: `${THEME}15`, color: THEME }}
                >
                  Enrolling Now
                </span>
                
                <h1 className="text-4xl md:text-5xl font-extrabold text-neutral-900 mb-6">
                  {course.CourseName}
                </h1>

                <p className="text-lg text-neutral-600 leading-relaxed">
                  {course.CourseDescription || "A comprehensive program designed to equip you with industry-relevant skills and practical knowledge."}
                </p>
              </div>

              {/* Price Section */}
              <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-2xl p-6">
                <p className="text-sm text-neutral-600 mb-2">Course Fee</p>
                <div className="flex items-baseline">
                  <span className="text-5xl font-extrabold" style={{ color: THEME }}>
                    ₹{course.CourseFees.toLocaleString()}
                  </span>
                  <span className="text-neutral-600 ml-3">one-time payment</span>
                </div>
                <p className="text-sm text-neutral-600 mt-3">
                  Includes all course materials, study resources, and certification
                </p>
              </div>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 pt-6">
                <button
                  onClick={() => router.push(`?enroll=true`)}
                  className="px-8 py-4 rounded-xl font-semibold text-white flex items-center justify-center gap-3 group"
                  style={{ background: THEME }}
                >
                  <CheckCircle className="w-5 h-5" />
                  Enroll Now
                  <ChevronRight className="w-5 h-5 group-hover:translate-x-2 transition-transform" />
                </button>
                
                <button className="px-8 py-4 rounded-xl font-semibold border-2 border-neutral-300 text-neutral-700 hover:border-neutral-400 transition-colors">
                  Download Syllabus
                </button>
              </div>

              {/* Key Highlights */}
             {/* KEY HIGHLIGHTS */}
<div className="pt-8 space-y-10">



  {/* Key Highlight Questions */}
  <div className="space-y-6 -mt-12">
    <h3 className="text-xl font-bold text-neutral-900">
      Key Highlights
    </h3>

    <div className="grid md:grid-cols-2 gap-6">

      <div className="p-5 rounded-2xl border bg-white">
        <h4 className="font-semibold text-neutral-900 mb-2">
          Who is this course for?
        </h4>
        <p className="text-neutral-700 text-sm">
          Ideal for students, freshers, and working professionals who want
          real-world skills and industry exposure.
        </p>
      </div>

      <div className="p-5 rounded-2xl border bg-white">
        <h4 className="font-semibold text-neutral-900 mb-2">
          What will you build by the end?
        </h4>
        <p className="text-neutral-700 text-sm">
          You’ll complete practical projects that you can showcase in your
          portfolio or interviews.
        </p>
      </div>

      <div className="p-5 rounded-2xl border bg-white">
        <h4 className="font-semibold text-neutral-900 mb-2">
          How is this different from online courses?
        </h4>
        <p className="text-neutral-700 text-sm">
          Offline mentorship, live doubt clearing, structured guidance, and
          real classroom learning—no recorded-only content.
        </p>
      </div>

      <div className="p-5 rounded-2xl border bg-white">
        <h4 className="font-semibold text-neutral-900 mb-2">
          What support do you get after completion?
        </h4>
        <p className="text-neutral-700 text-sm">
          Continued mentorship, placement guidance, and career support even
          after the course ends.
        </p>
      </div>   <div className="p-5 rounded-2xl border bg-white">
        <h4 className="font-semibold text-neutral-900 mb-2">
          What support do you get after completion?
        </h4>
        <p className="text-neutral-700 text-sm">
          Continued mentorship, placement guidance, and career support even
          after the course ends.
        </p>
      </div>   <div className="p-5 rounded-2xl border bg-white">
        <h4 className="font-semibold text-neutral-900 mb-2">
          What support do you get after completion?
        </h4>
        <p className="text-neutral-700 text-sm">
          Continued mentorship, placement guidance, and career support even
          after the course ends.
        </p>
      </div>

     

    </div>
  </div>
</div>

            </motion.div>
          </div>

          
        </div>
      </section>

      {/* ENROLL FORM MODAL */}
      <AnimatePresence>
        {showEnroll && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
            />
            
            {/* Modal */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
              <div 
                className="relative w-full max-w-2xl"
                onClick={e => e.stopPropagation()}
              >
                <EnrollForm courseId={courseId} onClose={closeModal} />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

// ENROLL FORM COMPONENT
function EnrollForm({ courseId, onClose }: { courseId: string; onClose: () => void }) {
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

    if (!/^\d{10}$/.test(form.phone)) {
      setError("Please enter a valid 10-digit phone number");
      return;
    }

    if (form.email && !/\S+@\S+\.\S+/.test(form.email)) {
      setError("Please enter a valid email address");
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

  return (
<div className="flex justify-center">
    
  <Card className="w-full max-w-lg rounded-3xl overflow-hidden border-0 shadow-2xl max-h-[90vh] flex flex-col">
  
  {/* Modal Header */}
  <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
    <div>
      <h2 className="text-xl font-bold text-neutral-900">Enroll Now</h2>
      <p className="text-neutral-600 text-xs mt-1">
        Secure your seat by filling the form
      </p>
    </div>
    <button
      onClick={onClose}
      className="w-9 h-9 rounded-full hover:bg-neutral-100 flex items-center justify-center"
    >
      <X className="w-5 h-5 text-neutral-500" />
    </button>
  </div>

  {/* Modal Body */}
  <div className="overflow-y-auto">

    {success ? (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="p-8 text-center"
      >
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-5">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>
        <h3 className="text-xl font-bold text-neutral-900 mb-2">
          Enrollment Received!
        </h3>
        <p className="text-sm text-neutral-600 mb-6">
          Our team will contact you within 24 hours.
        </p>
        <button
          onClick={onClose}
          className="px-6 py-3 rounded-xl font-semibold text-white"
          style={{ background: THEME }}
        >
          Close
        </button>
      </motion.div>
    ) : (
      <div className="p-5 -mt-8 md:p-6">

        {/* Course Info */}
        <div className="mb-6 p-4 rounded-xl bg-neutral-50">
          <p className="text-xs text-neutral-600 mb-1">
            You are enrolling for
          </p>
          <p className="font-semibold text-sm text-neutral-900">
            Course ID: {courseId}
          </p>
        </div>

        {/* Form */}
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Full Name *
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Your full name"
                className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:ring-2 focus:ring-offset-2"
                style={{ focusRingColor: THEME }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Phone Number *
              </label>
              <input
                name="phone"
                value={form.phone}
                onChange={handleChange}
                placeholder="10-digit mobile"
                className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:ring-2 focus:ring-offset-2"
                style={{ focusRingColor: THEME }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Email (Optional)
            </label>
            <input
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="your@email.com"
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 focus:ring-2 focus:ring-offset-2"
              style={{ focusRingColor: THEME }}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-700 mb-1">
              Message (Optional)
            </label>
            <textarea
              name="message"
              value={form.message}
              onChange={handleChange}
              rows={2}
              placeholder="Any questions?"
              className="w-full px-4 py-3 rounded-xl border border-neutral-300 resize-none focus:ring-2 focus:ring-offset-2"
              style={{ focusRingColor: THEME }}
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200">
              <p className="text-xs text-red-600">{error}</p>
            </div>
          )}

          {/* Footer */}
          <div className="pt-4 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-neutral-500">
              By submitting, you agree to our terms
            </p>

            <button
              onClick={submit}
              disabled={loading}
              className="w-full sm:w-auto px-6 py-3 rounded-xl font-semibold text-white flex items-center justify-center gap-2 disabled:opacity-60 hover:shadow-md transition"
              style={{ background: THEME }}
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  Submit
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    )}
  </div>
</Card>

</div>
  

  );
}