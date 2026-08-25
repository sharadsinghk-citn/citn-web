"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import CourseCard from "@/components/CourseCard";
import EmptyCourses from "@/components/EmptyCourses";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import type { PublicCourse } from "@/lib/theme";

export default function CourseShowcase() {
  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/public/onweb")
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setCourses(list.slice(0, 6));
      })
      .catch(() => setCourses([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="section-pad bg-white">
      <div className="page-wrap">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Programs</p>
          <h2 className="mt-3 display-title">Industry-ready courses</h2>
          <p className="muted-copy mt-3">
            Live programs from the CITN catalog. Posters and fees come from the server.
          </p>
        </Reveal>

        {loading ? (
          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse bg-neutral-100" />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <div className="mt-12">
            <EmptyCourses title="CITN's industry-ready courses" />
          </div>
        ) : (
          <>
            <Stagger className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => (
                <CourseCard key={course.CourseId} course={course} />
              ))}
            </Stagger>
            <Reveal className="mt-10 text-center">
              <Link href="/courses" className="btn-outline">
                View all courses
              </Link>
            </Reveal>
          </>
        )}
      </div>
    </section>
  );
}
