"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, Search, X } from "lucide-react";
import CourseCard from "@/components/CourseCard";
import EmptyCourses from "@/components/EmptyCourses";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import type { PublicCourse } from "@/lib/theme";
import DynamicSectionsProvider from "@/components/sections/DynamicSectionsProvider";
import SectionSlot from "@/components/sections/SectionSlot";

export default function CoursesBrowser() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [courses, setCourses] = useState<PublicCourse[]>([]);
  const [filters, setFilters] = useState<any>({ categories: [], tags: [] });
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(searchParams.get("q") || "");

  const category = searchParams.get("category") || "";
  const level = searchParams.get("level") || "";
  const type = searchParams.get("type") || "";
  const tags = searchParams.get("tags") || "";

  const setParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.replace(`/courses?${params.toString()}`, { scroll: false });
  };

  const toggleTag = (slug: string) => {
    const current = tags.split(",").filter(Boolean);
    const next = current.includes(slug)
      ? current.filter((t) => t !== slug)
      : [...current, slug];
    setParam("tags", next.join(","));
  };

  useEffect(() => {
    fetch("/api/public/course-filters")
      .then((r) => r.json())
      .then(setFilters)
      .catch(() => setFilters({ categories: [], tags: [] }));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (search) params.set("q", search);
      if (category) params.set("category", category);
      if (level) params.set("level", level);
      if (type) params.set("type", type);
      if (tags) params.set("tags", tags);
      setLoading(true);
      fetch(`/api/public/courses/filter?${params.toString()}`)
        .then((r) => r.json())
        .then((data) => setCourses(Array.isArray(data) ? data : []))
        .catch(() => setCourses([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [search, category, level, type, tags]);

  const FilterPanel = (
    <div className="space-y-6">
      <div>
        <p className="mb-2 text-sm font-semibold">Categories</p>
        <div className="space-y-1">
          {filters.categories?.map((c: any) => (
            <label key={c.CategoryId} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={category === c.Slug}
                onChange={() => setParam("category", category === c.Slug ? "" : c.Slug)}
              />
              {c.Name}
            </label>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Level</p>
        {["Beginner", "Intermediate", "Advanced"].map((item) => (
          <label key={item} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={level === item}
              onChange={() => setParam("level", level === item ? "" : item)}
            />
            {item}
          </label>
        ))}
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Course type</p>
        {["Certificate", "Diploma"].map((item) => (
          <label key={item} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={type === item}
              onChange={() => setParam("type", type === item ? "" : item)}
            />
            {item}
          </label>
        ))}
      </div>
      <div>
        <p className="mb-2 text-sm font-semibold">Tags</p>
        <div className="flex flex-wrap gap-2">
          {filters.tags?.map((tag: any) => {
            const on = tags.split(",").includes(tag.Slug);
            return (
              <button
                key={tag.TagId}
                onClick={() => toggleTag(tag.Slug)}
                className={`px-2.5 py-1 text-xs ${
                  on ? "bg-orange-500 text-white" : "border border-neutral-200 bg-neutral-50"
                }`}
              >
                {tag.Name}
              </button>
            );
          })}
        </div>
      </div>
      <button onClick={() => router.replace("/courses")} className="text-sm text-orange-700">
        Reset filters
      </button>
    </div>
  );

  return (
    <DynamicSectionsProvider page="courses">
    <main className="min-h-screen bg-[#fafafa]">
      <SectionSlot anchor="hero" placement="before" />
      <section className="mesh-grid">
        <div className="page-wrap pt-28 pb-8 md:pt-32">
          <Reveal clip>
            <p className="eyebrow">Programs</p>
            <h1 className="rule-title mt-4 display-title">Explore our course catalog</h1>
            <div className="relative mt-6 max-w-xl">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search courses"
                className="w-full border border-neutral-200 bg-white py-3 pl-11 pr-4 text-sm outline-none focus:border-orange-400"
              />
            </div>
          </Reveal>
          <div className="mt-4 lg:hidden">
            <button onClick={() => setDrawer(true)} className="btn-outline">
              <Filter size={16} /> Filter
            </button>
          </div>
        </div>
      </section>
      <SectionSlot anchor="hero" placement="after" />

      <SectionSlot anchor="catalog" placement="before" />
      <section className="page-wrap pb-20">
        <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
          <aside className="hidden border border-neutral-200 bg-white p-5 lg:block">
            {FilterPanel}
          </aside>
          <div>
            {loading ? (
              <div className="grid gap-6 md:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-72 animate-pulse bg-white" />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <EmptyCourses />
            ) : (
              <Stagger className="grid gap-6 md:grid-cols-2" key={`${category}-${level}-${type}-${tags}-${search}`}>
                {courses.map((course) => (
                  <CourseCard key={course.CourseId} course={course} />
                ))}
              </Stagger>
            )}
          </div>
        </div>
      </section>
      <SectionSlot anchor="catalog" placement="after" />

      <SectionSlot anchor="footer" placement="before" />

      {drawer && (
        <div className="fixed inset-0 z-[90] lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto border-t border-neutral-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <p className="font-semibold">Filters</p>
              <button onClick={() => setDrawer(false)}>
                <X size={18} />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}
    </main>
    </DynamicSectionsProvider>
  );
}
