"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card } from "@/components/ui/card";
import { Clock, Search, CheckCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { Variants } from "framer-motion";

type Course = {
  CourseId: number;
  CourseName: string;
  CourseFees: number;
  CourseDuration: string;
  CourseDescription?: string;
  CoursePoster?: string | null;
};

const THEME = "#f59e0b";

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [filtered, setFiltered] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [priceFilter, setPriceFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();

const priceOptions = [
  { label: "All Prices", value: "all" },
  { label: "Under ₹5,000", value: "low" },
  { label: "₹5,000 – ₹10,000", value: "mid" },
  { label: "Above ₹10,000", value: "high" },
];

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/public/courses`)
      .then(res => res.json())
      .then(data => {
        setCourses(data);
        setFiltered(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    let result = courses.filter(c =>
      c.CourseName.toLowerCase().includes(search.toLowerCase()) ||
      (c.CourseDescription || "").toLowerCase().includes(search.toLowerCase())
    );

    if (priceFilter !== "all") {
      result = result.filter(course => {
        if (priceFilter === "low") return course.CourseFees < 5000;
        if (priceFilter === "mid") return course.CourseFees >= 5000 && course.CourseFees <= 10000;
        if (priceFilter === "high") return course.CourseFees > 10000;
        return true;
      });
    }

    setFiltered(result);
  }, [search, priceFilter, courses]);

 const cardVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
  },

  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.1,
      duration: 0.4,
      ease: "easeOut" as const,
    },
  }),

  hover: {
    y: -8,
    scale: 1.02,
    transition: {
      duration: 0.2,
      ease: "easeOut" as const,
    },
  },
};

  if (loading) {
    return (
      <section className="py-24 text-center text-neutral-500">
        Loading courses...
      </section>
    );
  }

  return (
    <section className="px-4 sm:px-6 py-24 bg-gradient-to-b from-neutral-50 via-white to-neutral-50">
      <div className="max-w-7xl mx-auto">

        {/* HEADER */}
        <div className="text-center mt-10 mb-16">
       

          <h1 className="text-5xl md:text-6xl font-extrabold mb-6">
            Explore Our <span style={{ color: THEME }}>Course Catalog</span>
          </h1>

          <p className="text-xl text-neutral-600 max-w-3xl mx-auto">
            Discover comprehensive programs designed to help you build real skills and advance your career.
          </p>
        </div>

        {/* SEARCH & PRICE FILTER */}
        <div className="bg-white rounded-2xl shadow-lg p-4 mb-14 border border-neutral-100 flex flex-col lg:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" />
            <input
              type="text"
              placeholder="Search courses or topics..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-12 py-3 bg-transparent outline-none"
            />
          </div>
<div className="relative">
  <button
    className="px-5 py-3 rounded-xl bg-neutral-100 text-sm font-medium flex items-center gap-2"
    onClick={() => setOpen(!open)}
  >
    {priceOptions.find(p => p.value === priceFilter)?.label}
  </button>

  {open && (
    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border z-50">
      {priceOptions.map(opt => (
        <button
          key={opt.value}
          onClick={() => {
            setPriceFilter(opt.value);
            setOpen(false);
          }}
          className="w-full px-4 py-3 text-left hover:bg-neutral-100 text-sm"
        >
          {opt.label}
        </button>
      ))}
    </div>
  )}
</div>
        </div>

        {/* COURSES GRID */}
        <AnimatePresence>
          {filtered.length === 0 ? (
            <div className="text-center py-20 text-neutral-600">
              No courses found
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((course, index) => (
                <motion.div
                  key={course.CourseId}
                  custom={index}
                  variants={cardVariants}
                  initial="hidden"
                  animate="visible"
                  whileHover="hover"
                  onMouseEnter={() => setHoveredCard(course.CourseId)}
                  onMouseLeave={() => setHoveredCard(null)}
                >
                  <Card className="rounded-3xl overflow-hidden shadow-lg bg-white">

                    {/* IMAGE */}
                    <div className="relative -mt-6">
                      <img
                        src={`${process.env.NEXT_PUBLIC_API_URL}/images/courses/${course.CoursePoster ?? "placeholder.png"}`}
                        alt={course.CourseName}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 " />
                    </div>
{/* CONTENT */}
<div className="p-6 -mt-8">
  <h3 className="text-xl font-bold -mb-5 line-clamp-2 h-14">
    {course.CourseName}
  </h3>

  <div className="flex items-center mt-4 gap-2 text-sm text-neutral-600 mb-3">

  </div>

  <p className="text-sm text-neutral-600 mb-5 line-clamp-2">
    {course.CourseDescription || "Comprehensive course with hands-on learning."}
  </p>

  {/* FOOTER */}
  <div className="flex items-center justify-between pt-5 border-t gap-4">
    {/* PRICE */}
    <div
      className="text-2xl font-extrabold whitespace-nowrap"
      style={{ color: THEME }}
    >
      ₹{course.CourseFees.toLocaleString()}
    </div>

    {/* CTA BUTTONS */}
    <div className="flex gap-3">
      <button
        className="px-4 py-2 rounded-xl text-sm font-semibold border hover:bg-neutral-100 transition"
        onClick={() => router.push(`/courses/${course.CourseId}`)}
      >
        View Details
      </button>

      <button
        className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition hover:opacity-90"
        style={{ background: THEME }}
        onClick={() =>
          router.push(`/courses/${course.CourseId}?enroll=true`)
        }
      >
        Enroll Now
      </button>
    </div>
  </div>
</div>
      </Card>
                </motion.div>
              ))}
            </div>
          )}
          
        </AnimatePresence>
      </div>

      <style jsx global>{`
        .line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>
    </section>
  );
}
