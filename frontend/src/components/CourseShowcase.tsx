"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState, useRef, useCallback } from "react";
import {
  Users,
  ChevronLeft,
  ChevronRight,
  Star,
  Clock,
  BookOpen,
  Target,
  CheckCircle,
} from "lucide-react";
import Link from "next/link";

type Course = {
  CourseId: number;
  CourseName: string;
  CourseFees: number;
  CourseDuration: string;
  CourseDescription?: string;
  CoursePoster?: string | null;
  rating?: string;
  enrolledStudents?: number;
  level?: "Beginner" | "Intermediate" | "Advanced";
};

const THEME = "#f59e0b";
const AUTO_SLIDE_DELAY = 5000;
const MAX_DESC_WORDS = 50;

function truncateWords(text = "", maxWords = MAX_DESC_WORDS) {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(" ") + "...";
}

function StatPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2 bg-black/40 px-3 py-2 rounded-full backdrop-blur-sm text-white font-semibold shadow text-sm">
      {children}
    </span>
  );
}

export default function CourseShowcase() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const intervalRef = useRef<number | null>(null);

  const activeCourse = courses[activeIndex];

  const startAutoSlide = useCallback(() => {
    if (intervalRef.current) window.clearInterval(intervalRef.current);
    intervalRef.current = window.setInterval(() => {
      setActiveIndex((prev) =>
        courses.length ? (prev + 1) % courses.length : 0
      );
    }, AUTO_SLIDE_DELAY);
  }, [courses.length]);

  const stopAutoSlide = useCallback(() => {
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!courses.length) return;
    if (!paused) startAutoSlide();
    return () => stopAutoSlide();
  }, [courses.length, paused, startAutoSlide, stopAutoSlide]);

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/public/courses`)
      .then((res) => res.json())
      .then((data) => {
        const enhanced = data.map((course: Course) => ({
          ...course,
          rating: (4.4 + Math.random() * 0.6).toFixed(1),
          enrolledStudents: Math.floor(Math.random() * 800) + 150,
          level: ["Beginner", "Intermediate", "Advanced"][
            Math.floor(Math.random() * 3)
          ] as Course["level"],
        }));
        setCourses(enhanced);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const goNext = () =>
    setActiveIndex((i) => (courses.length ? (i + 1) % courses.length : 0));
  const goPrev = () =>
    setActiveIndex((i) =>
      courses.length ? (i - 1 + courses.length) % courses.length : 0
    );

  if (loading) {
    return (
      <section className="px-4 sm:px-6 py-20">
        <div className="max-w-7xl mx-auto">
          <div className="h-[420px] sm:h-[520px] rounded-3xl bg-neutral-200 animate-pulse" />
        </div>
      </section>
    );
  }

  return (
    <section className="px-4 sm:px-6">
      {/* HEADER */}
      <motion.div
        initial={{ opacity: 0, y: -25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="max-w-7xl mx-auto text-center mt-6 sm:mt-10 mb-12 sm:mb-16"
      >
        <h1 className="font-extrabold text-5xl sm:text-5xl text-neutral-900 leading-tight">
          Industry-Ready Courses
          <span className="block mt-2" style={{ color: THEME }}>
            Designed for Real Careers
          </span>
        </h1>

        <p className="mt-4 sm:mt-5 text-base sm:text-lg text-neutral-600 max-w-2xl mx-auto">
          Carefully structured programs with expert mentorship, hands-on
          projects, and career-focused outcomes — not just theory.
        </p>
      </motion.div>

      <div className="max-w-7xl mx-auto mb-20">
        <div
          className="relative"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          {/* NAV (desktop only) */}
          <div className="hidden md:flex absolute inset-y-0 -left-20 -right-20 items-center justify-between z-30 px-3">
            <button
              onClick={() => {
                goPrev();
                startAutoSlide();
              }}
              className="bg-white/90 backdrop-blur p-4 rounded-full shadow-xl border"
            >
              <ChevronLeft />
            </button>
            <button
              onClick={() => {
                goNext();
                startAutoSlide();
              }}
              className="bg-white/90 backdrop-blur p-4 rounded-full shadow-xl border"
            >
              <ChevronRight />
            </button>
          </div>

          <AnimatePresence mode="wait">
            {activeCourse && (
              <motion.div
                key={activeCourse.CourseId}
                initial={{ opacity: 0, x: 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -40 }}
                transition={{ duration: 0.4 }}
                className="grid lg:grid-cols-2   items-center" style={{gap:'3rem'}}
              >
                {/* IMAGE */}
                <div className="relative rounded-3xl overflow-hidden shadow-2xl border">
                  <img
                    src={`${process.env.NEXT_PUBLIC_API_URL}/images/courses/${
                      activeCourse.CoursePoster ?? "placeholder.png"
                    }`}
                    alt={activeCourse.CourseName}
                    className="w-full h-[260px] sm:h-[360px] lg:h-[440px] object-cover"
                  />

                  <div className="absolute inset-0 bg-black/10" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

                  <div className="absolute top-4 left-4 flex flex-wrap gap-2 z-10">
                    <span className="bg-white px-3 py-1 rounded-full text-xs font-semibold shadow">
                      <BookOpen className="inline w-4 h-4 mr-1" />
                      {activeCourse.level}
                    </span>
                    <span className="bg-white px-3 py-1 rounded-full text-xs font-semibold shadow">
                      <Clock className="inline w-4 h-4 mr-1" />
                      {activeCourse.CourseDuration}
                    </span>
                  </div>

                  <div className="absolute bottom-4 left-4 right-4 flex flex-wrap justify-between gap-3 z-10">
                    <StatPill>
                      <Users className="w-4 h-4" />
                      {activeCourse.enrolledStudents}+ Learners
                    </StatPill>
                    <StatPill>
                      <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                      {activeCourse.rating}/5
                    </StatPill>
                  </div>
                </div>

                {/* DETAILS */}
                <div className="space-y-6">
                  <h2 className="text-4xl sm:text-3xl font-extrabold text-neutral-900">
                    {activeCourse.CourseName}
                  </h2>

                  <p className="text-base sm:text-lg text-neutral-700">
                    {truncateWords(
                      activeCourse.CourseDescription ||
                        "A career-oriented program built to deliver practical expertise and real-world readiness."
                    )}
                  </p>

                  <div className="grid sm:grid-cols-2 gap-4">
                    {[
                      "Hands-on Projects",
                      "Expert Mentorship",
                      "Industry Certificate",
                      "Career Guidance",
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center">
                          <CheckCircle className="w-4 h-4 text-amber-600" />
                        </div>
                        <span className="font-medium text-neutral-700">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-5 border-t">
                    <div className="flex flex-col sm:flex-row justify-between gap-6">
                      <div>
                        <p className="text-sm text-neutral-500">
                          Total Course Fee
                        </p>
                        <div className="flex items-baseline gap-3">
                          <p className="text-3xl font-extrabold">
                            ₹{activeCourse.CourseFees.toLocaleString()}
                          </p>
                          <span className="line-through text-neutral-400">
                            ₹
                            {(
                              activeCourse.CourseFees * 1.3
                            ).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3">
                        <Link
                          href={`/courses/${activeCourse.CourseId}?enroll=true`}
                          className="px-8 py-3 rounded-xl text-white font-bold shadow hover:shadow-xl flex items-center justify-center gap-2"
                          style={{
                            background: `linear-gradient(135deg, ${THEME}, #f97316)`,
                          }}
                        >
                          <Target className="w-4 h-4" />
                          Enroll Now
                        </Link>

                        <Link
                          href={`/courses/${activeCourse.CourseId}`}
                          className="px-6 py-3 rounded-xl border-2 font-semibold hover:bg-amber-50 text-center"
                        >
                          View Curriculum
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
