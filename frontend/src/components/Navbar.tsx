"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  ChevronDown,
  BookOpen,
  GraduationCap,
  Monitor,
  Languages,
} from "lucide-react";
import { useGSAP } from "@gsap/react";
import { useAuth } from "@/context/AuthContext";
import BrandMark from "@/components/BrandMark";
import Magnetic from "@/components/motion/Magnetic";
import {
  NavbarChristmasTrim,
  NavbarSantaHatAccent,
} from "@/components/christmas/ChristmasDecorations";
import { isDecorationsActive } from "@/components/christmas/christmas-config";
import { coursePosterUrl, type PublicCourse } from "@/lib/theme";
import { ensureGsap, gsap, prefersReducedMotion } from "@/lib/gsapClient";

type CourseCategoryKey =
  | "computer-courses"
  | "tuition-courses"
  | "language-courses";

function categorize(list: PublicCourse[]) {
  const buckets: Record<CourseCategoryKey, PublicCourse[]> = {
    "computer-courses": [],
    "tuition-courses": [],
    "language-courses": [],
  };

  list.forEach((course) => {
    const title = course.CourseName?.toLowerCase() || "";
    if (
      title.includes("computer") ||
      title.includes("excel") ||
      title.includes("tally") ||
      title.includes("dtp") ||
      title.includes("typing") ||
      title.includes("web") ||
      title.includes("graphic") ||
      title.includes("desktop") ||
      title.includes("ms office") ||
      title.includes("ai") ||
      title.includes("diploma in computer")
    ) {
      buckets["computer-courses"].push(course);
    } else if (
      title.includes("english") ||
      title.includes("german") ||
      title.includes("french") ||
      title.includes("speaking") ||
      title.includes("language")
    ) {
      buckets["language-courses"].push(course);
    } else {
      buckets["tuition-courses"].push(course);
    }
  });

  return buckets;
}

const mobileLinks = [
  { href: "/", label: "Home" },
  { href: "/courses", label: "Courses" },
  { href: "/about", label: "About" },
  { href: "/admissions", label: "Admissions" },
  { href: "/contact", label: "Contact" },
];

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [showCourses, setShowCourses] = useState(false);
  const [activeCategory, setActiveCategory] =
    useState<CourseCategoryKey>("computer-courses");
  const [courses, setCourses] = useState<Record<CourseCategoryKey, PublicCourse[]>>({
    "computer-courses": [],
    "tuition-courses": [],
    "language-courses": [],
  });
  const [loadingCourses, setLoadingCourses] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        setLoadingCourses(true);
        const res = await fetch("/api/public/onweb");
        const data = await res.json();
        setCourses(categorize(Array.isArray(data) ? data : []));
      } catch {
        setCourses({
          "computer-courses": [],
          "tuition-courses": [],
          "language-courses": [],
        });
      } finally {
        setLoadingCourses(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    setOpen(false);
    setShowCourses(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest(".courses-menu")) setShowCourses(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  useGSAP(
    () => {
      ensureGsap();
      const el = headerRef.current;
      if (!el || prefersReducedMotion()) return;
      gsap.fromTo(
        el,
        { y: -24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.55,
          ease: "power3.out",
          clearProps: "transform",
        }
      );
    },
    { scope: headerRef }
  );

  useGSAP(
    () => {
      ensureGsap();
      const panel = panelRef.current;
      if (!showCourses || !panel) return;
      if (prefersReducedMotion()) return;
      gsap.fromTo(
        panel,
        { y: 10, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.28, ease: "power3.out" }
      );
    },
    { dependencies: [showCourses] }
  );

  useGSAP(
    () => {
      ensureGsap();
      const sheet = mobileRef.current;
      if (!open || !sheet) return;
      if (prefersReducedMotion()) return;
      gsap.fromTo(
        sheet,
        { x: "-16%", opacity: 0.7 },
        { x: "0%", opacity: 1, duration: 0.32, ease: "power3.out" }
      );
    },
    { dependencies: [open] }
  );

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const dashboardHref =
    user?.role === "admin"
      ? "/admin/dashboard"
      : user?.role === "teacher"
        ? "/teacher/dashboard"
        : user?.role === "student"
          ? "/student/dashboard"
          : null;

  const categories: {
    key: CourseCategoryKey;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { key: "computer-courses", label: "Computer courses", icon: <Monitor size={15} /> },
    { key: "tuition-courses", label: "Tuition courses", icon: <GraduationCap size={15} /> },
    { key: "language-courses", label: "Language courses", icon: <Languages size={15} /> },
  ];

  const links = [
    { href: "/", label: "Home" },
    { href: "/about", label: "About" },
    { href: "/admissions", label: "Admissions" },
    { href: "/contact", label: "Contact" },
  ];

  const mobileMenu =
    mounted && open
      ? createPortal(
          <div className="fixed inset-0 z-[200] lg:hidden">
            <button
              type="button"
              aria-label="Close menu"
              className="absolute inset-0 bg-neutral-950/45"
              onClick={() => setOpen(false)}
            />
            <div
              ref={mobileRef}
              className="citn-mobile-drawer absolute inset-y-0 left-0 flex h-dvh w-[min(100%,22rem)] flex-col bg-white shadow-[16px_0_40px_rgba(23,23,23,0.18)]"
            >
              <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-neutral-200 px-4">
                <BrandMark compact />
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-2 text-neutral-800"
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
              </div>

              <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-4">
                {mobileLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={`block px-3 py-3 text-base ${
                      isActive(link.href)
                        ? "bg-orange-50 font-medium text-orange-700"
                        : "text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>

              <div className="shrink-0 space-y-3 border-t border-neutral-200 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                {!user && (
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="block border border-neutral-200 px-4 py-3 text-center text-sm font-medium"
                  >
                    Login
                  </Link>
                )}
                {user && dashboardHref && (
                  <button
                    type="button"
                    onClick={() => {
                      router.push(dashboardHref);
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-center gap-2 border border-neutral-200 px-4 py-3 text-sm"
                  >
                    <LayoutDashboard size={16} />
                    Dashboard
                  </button>
                )}
                {user && (
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      setOpen(false);
                      router.push("/login");
                    }}
                    className="flex w-full items-center justify-center gap-2 border border-neutral-200 px-4 py-3 text-sm"
                  >
                    <LogOut size={16} />
                    Logout
                  </button>
                )}
                <Link
                  href="/contact"
                  onClick={() => setOpen(false)}
                  className="btn-primary w-full"
                >
                  Get Free Counselling
                </Link>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  const festive = isDecorationsActive();

  return (
    <header
      ref={headerRef}
      className="citn-public-header fixed inset-x-0 top-0 z-[80] border-b border-neutral-200 bg-white"
    >
      <NavbarChristmasTrim />
      <div
        className={`relative z-10 mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 ${
          festive
            ? "px-4 sm:px-8 md:px-24 lg:px-28 xl:px-16"
            : "px-4 sm:px-8"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="p-2 text-neutral-800 lg:hidden"
            aria-label="Open menu"
            aria-expanded={open}
            aria-controls="mobile-nav"
          >
            <Menu size={20} />
          </button>
          <BrandMark compact />
        </div>

        <nav className="hidden items-center gap-1 lg:flex">
          <Link
            href="/"
            className={`px-3 py-2 text-sm ${
              isActive("/")
                ? "citn-nav-active font-medium text-orange-700"
                : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950"
            }`}
          >
            Home
          </Link>

          <div className="relative courses-menu">
            <button
              type="button"
              onClick={() => setShowCourses((v) => !v)}
              className={`flex items-center gap-1 px-3 py-2 text-sm ${
                pathname.startsWith("/courses") || showCourses
                  ? "citn-nav-active font-medium text-orange-700"
                  : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950"
              }`}
            >
              Courses
              <ChevronDown
                size={14}
                className={`transition ${showCourses ? "rotate-180" : ""}`}
              />
            </button>

            {showCourses && (
              <div
                ref={panelRef}
                className="absolute left-1/2 top-full z-[90] mt-2 w-[680px] -translate-x-1/2 overflow-hidden border border-neutral-200 bg-white shadow-[8px_8px_0_0_rgba(23,23,23,0.12)]"
              >
                <div className="flex min-h-[20rem]">
                  <div className="w-[38%] space-y-1 border-r border-neutral-200 bg-neutral-50 p-3">
                    {categories.map((category) => (
                      <button
                        type="button"
                        key={category.key}
                        onClick={() => setActiveCategory(category.key)}
                        className={`flex w-full items-center gap-2 px-3 py-3 text-left text-sm ${
                          activeCategory === category.key
                            ? "bg-white font-medium text-orange-700"
                            : "text-neutral-600 hover:bg-white"
                        }`}
                      >
                        {category.icon}
                        {category.label}
                      </button>
                    ))}
                    <Link
                      href="/courses"
                      onClick={() => setShowCourses(false)}
                      className="mt-2 block px-3 py-3 text-sm font-semibold text-orange-700 hover:bg-white"
                    >
                      View all courses
                    </Link>
                  </div>

                  <div className="w-[62%] overflow-y-auto bg-white p-4">
                    {loadingCourses ? (
                      <p className="py-10 text-center text-sm text-neutral-500">
                        Loading courses…
                      </p>
                    ) : courses[activeCategory].length === 0 ? (
                      <div className="py-8 text-center">
                        <BookOpen className="mx-auto mb-2 text-neutral-300" />
                        <p className="text-sm text-neutral-500">
                          No courses in this category yet.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {courses[activeCategory].map((course) => (
                          <button
                            type="button"
                            key={course.CourseId}
                            onClick={() => {
                              router.push(`/courses/${course.CourseId}`);
                              setShowCourses(false);
                            }}
                            className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-neutral-50"
                          >
                            <div className="h-11 w-11 overflow-hidden bg-neutral-100">
                              <img
                                src={coursePosterUrl(course.CoursePoster)}
                                alt=""
                                className="h-full w-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = "/logo2.png";
                                }}
                              />
                            </div>
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-neutral-900">
                                {course.CourseName}
                              </span>
                              {course.CourseDuration && (
                                <span className="block text-xs text-neutral-500">
                                  {course.CourseDuration}
                                </span>
                              )}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {links.slice(2).map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`px-3 py-2 text-sm ${
                isActive(link.href)
                  ? "citn-nav-active font-medium text-orange-700"
                  : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-950"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {user ? (
            <>
              {dashboardHref && (
                <button
                  type="button"
                  onClick={() => router.push(dashboardHref)}
                  className="text-sm text-neutral-600 hover:text-neutral-950"
                >
                  Dashboard
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.push("/login");
                }}
                className="text-sm text-neutral-600 hover:text-neutral-950"
              >
                Logout
              </button>
            </>
          ) : (
            <Link href="/login" className="text-sm text-neutral-600 hover:text-neutral-950">
              Login
            </Link>
          )}
          <Magnetic>
            <div className="relative inline-flex">
              <Link href="/contact" className="btn-primary">
                Get Free Counselling
              </Link>
              <NavbarSantaHatAccent />
            </div>
          </Magnetic>
        </div>
      </div>

      {mobileMenu}
    </header>
  );
}
