"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";
import { useGSAP } from "@gsap/react";
import {
  coursePosterUrl,
  formatFee,
  type PublicCourse,
} from "@/lib/theme";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";

export default function CourseCard({ course }: { course: PublicCourse }) {
  const router = useRouter();
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      ensureGsap();
      const el = ref.current;
      if (!el || prefersReducedMotion()) return;
      const img = el.querySelector("img");
      const bar = el.querySelector(".card-bar");

      const enter = () => {
        gsap.to(el, {
          x: -4,
          y: -4,
          boxShadow: "8px 8px 0 0 #171717",
          duration: 0.22,
          ease: "power2.out",
        });
        if (img) gsap.to(img, { scale: 1.07, duration: 0.5, ease: "power2.out" });
        if (bar) gsap.to(bar, { scaleX: 1, duration: 0.35, ease: "power3.out" });
      };
      const leave = () => {
        gsap.to(el, {
          x: 0,
          y: 0,
          boxShadow: "0px 0px 0 0 rgba(0,0,0,0)",
          duration: 0.22,
          ease: "power2.out",
        });
        if (img) gsap.to(img, { scale: 1, duration: 0.45, ease: "power2.out" });
        if (bar) gsap.to(bar, { scaleX: 0, duration: 0.28, ease: "power2.in" });
      };

      el.addEventListener("mouseenter", enter);
      el.addEventListener("mouseleave", leave);
      return () => {
        el.removeEventListener("mouseenter", enter);
        el.removeEventListener("mouseleave", leave);
      };
    },
    { scope: ref }
  );

  return (
    <article ref={ref} className="surface-card overflow-hidden">
      <button
        type="button"
        onClick={() => router.push(`/courses/${course.CourseId}`)}
        className="block w-full text-left"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-neutral-100">
          <img
            src={coursePosterUrl(course.CoursePoster)}
            alt={course.CourseName}
            className="h-full w-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src = "/logo2.png";
            }}
          />
          <span className="card-bar pointer-events-none absolute inset-x-0 bottom-0 h-1 origin-left scale-x-0 bg-orange-500" />
        </div>
      </button>

      <div className="p-5">
        <h3 className="line-clamp-2 min-h-12 font-display text-lg font-semibold text-neutral-950">
          {course.CourseName}
        </h3>
        {course.CourseDuration ? (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-neutral-500">
            <Clock size={14} />
            {course.CourseDuration}
          </p>
        ) : null}
        {course.CourseDescription ? (
          <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-neutral-500">
            {course.CourseDescription}
          </p>
        ) : null}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-neutral-200 pt-4">
          <p className="text-lg font-semibold text-orange-600">
            {formatFee(course.CourseFees)}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
              onClick={() => router.push(`/courses/${course.CourseId}`)}
            >
              Details
            </button>
            <button
              type="button"
              className="bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600"
              onClick={() =>
                router.push(`/courses/${course.CourseId}?enroll=true`)
              }
            >
              Enroll
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
