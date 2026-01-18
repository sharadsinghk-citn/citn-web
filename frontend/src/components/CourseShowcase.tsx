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
import Image from "next/image";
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

function truncateWords(text = "", maxWords = 50) {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) return text;
  return words.slice(0, maxWords).join(" ") + "...";
}

function StatPill({ children }: { children: React.ReactNode }) {
  return (
    <span className="
      flex items-center gap-1 md:gap-2 
      bg-black/40 px-2 md:px-3 py-1 md:py-2 
      rounded-full backdrop-blur-sm text-white 
      font-semibold shadow text-[10px] md:text-sm
    ">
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
        setCourses(data);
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

if (!loading && courses.length === 0) {
  return (
    <section className="px-6 py-16 text-center">
     <h1 className="
          font-extrabold 
          text-2xl md:text-5xl 
          text-neutral-900 leading-tight
        ">
          CITN's Industry-Ready Courses
          <span className="block mt-1 mb-10 md:mt-2" style={{ color: THEME }}>
            Designed for Real Careers
          </span>
        </h1>

      <p className="text-gray-700 mb-4">
        Courses are currently being updated.  
        Please <a href="/contact" className="text-amber-600 font-semibold">Contact CITN Institute </a>  
         to know more about available computer courses in Asola Fatehpur Beri, South Delhi.
      </p>
      <center>
<div className="hidden sm:block">

      <Image src={"/HomeBanner/222.png"} width={10000} height={200} alt={""}></Image>
</div>
<div className="block sm:hidden">
      <Image src={"/HomeBanner/mob2.png"} width={10000} height={200} alt={""}></Image>

</div>
      </center>
    </section>
  );
}


  return (
    <section className="px-3 md:px-6">
      {/* HEADER */}
      <motion.div
        initial={{ opacity: 0, y: -25 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="max-w-7xl mx-auto text-center mt-4 md:mt-10 mb-8 md:mb-16"
      >
        <h1 className="
          font-extrabold 
          text-2xl md:text-5xl 
          text-neutral-900 leading-tight
        ">
          Industry-Ready Courses
          <span className="block mt-1 md:mt-2" style={{ color: THEME }}>
            Designed for Real Careers
          </span>
        </h1>

        <p className="
          mt-2 md:mt-5 
          text-xs md:text-lg 
          text-neutral-600 
          max-w-2xl mx-auto
        ">
          Carefully structured programs with expert mentorship and real-world outcomes.
        </p>
      </motion.div>

      <div className="max-w-7xl mx-auto mb-12 md:mb-20">
        <div
          className="relative"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          {/* NAV (desktop only) */}
          <div className="hidden md:flex absolute inset-y-0 -left-20 -right-20 items-center justify-between z-30 px-3">
            <button
              onClick={goPrev}
              className="bg-white/90 backdrop-blur p-4 rounded-full shadow-xl border"
            >
              <ChevronLeft />
            </button>
            <button
              onClick={goNext}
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
                className="grid lg:grid-cols-2 gap-4 md:gap-12 items-center"
              >
                {/* IMAGE */}
                <div className="relative rounded-2xl md:rounded-3xl overflow-hidden shadow-xl md:shadow-2xl border">
                  <img
                    src={`${process.env.NEXT_PUBLIC_API_URL}/images/courses/${
                      activeCourse.CoursePoster ?? "placeholder.png"
                    }`}
                    alt={activeCourse.CourseName}
                    className="w-full h-[200px] md:h-[440px] object-cover"
                  />

                  <div className="absolute top-2 md:top-4 left-2 md:left-4 flex gap-1 md:gap-2">
                    <span className="bg-white px-2 md:px-3 py-1 rounded-full text-[10px] md:text-xs font-semibold shadow">
                      <BookOpen className="inline w-3 md:w-4 h-3 md:h-4 mr-1" />
                      {activeCourse.level}
                    </span>
                    <span className="bg-white px-2 md:px-3 py-1 rounded-full text-[10px] md:text-xs font-semibold shadow">
                      <Clock className="inline w-3 md:w-4 h-3 md:h-4 mr-1" />
                      {activeCourse.CourseDuration}
                    </span>
                  </div>

                  <div className="absolute bottom-2 md:bottom-4 left-2 md:left-4 right-2 md:right-4 flex justify-between">
                    <StatPill>
                      <Users className="w-3 md:w-4 h-3 md:h-4" />
                      {activeCourse.enrolledStudents}+ Learners
                    </StatPill>
                    <StatPill>
                      <Star className="w-3 md:w-4 h-3 md:h-4 text-yellow-400 fill-yellow-400" />
                      {activeCourse.rating}/5
                    </StatPill>
                  </div>
                </div>

                {/* DETAILS */}
                <div className="space-y-3 md:space-y-6">
                  <h2 className="text-xl md:text-3xl font-extrabold text-neutral-900">
                    {activeCourse.CourseName}
                  </h2>

                  <p className="text-xs md:text-lg text-neutral-700">
                    {truncateWords(
                      activeCourse.CourseDescription || "",
                      window.innerWidth < 768 ? 18 : 50
                    )}
                  </p>

                  <div className="grid grid-cols-2 gap-2 md:gap-4">
                    {[
                      "Hands-on Projects",
                      "Expert Mentorship",
                      "Industry Certificate",
                      "Career Guidance",
                    ].map((item, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <div className="w-6 md:w-8 h-6 md:h-8 rounded-full bg-amber-100 flex items-center justify-center">
                          <CheckCircle className="w-3 md:w-4 h-3 md:h-4 text-amber-600" />
                        </div>
                        <span className="text-[11px] md:text-base font-medium">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 md:pt-5 border-t">
                    <div className="flex flex-col md:flex-row justify-between gap-3 md:gap-6">
                      <div>
                        <p className="text-[10px] md:text-sm text-neutral-500">
                          Total Course Fee
                        </p>
                        <div className="flex items-baseline gap-2">
                          <p className="text-lg md:text-3xl font-extrabold">
                            ₹{activeCourse.CourseFees.toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col md:flex-row gap-2 md:gap-3">
                        <Link
                          href={`/courses/${activeCourse.CourseId}?enroll=true`}
                          className="
                            px-4 md:px-8 py-2 md:py-3 
                            rounded-lg md:rounded-xl 
                            text-white text-sm md:text-base
                            font-bold shadow hover:shadow-xl 
                            flex items-center justify-center gap-2
                          "
                          style={{
                            background: `linear-gradient(135deg, ${THEME}, #f97316)`,
                          }}
                        >
                          <Target className="w-3 md:w-4 h-3 md:h-4" />
                          Enroll Now
                        </Link>

                        <Link
                          href={`/courses`}
                          className="
                            px-4 md:px-6 py-2 md:py-3 
                            rounded-lg md:rounded-xl 
                            border-2 font-semibold 
                            text-sm md:text-base
                            text-center
                          "
                        >
                          View Courses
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
