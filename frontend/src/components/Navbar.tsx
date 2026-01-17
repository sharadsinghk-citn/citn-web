"use client";

import Image from "next/image";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import {
  Menu,
  X,
  Bell,
  ChevronDown,
  User,
  Settings,
  LogOut,
  BookOpen,
  Users,
  Phone,
  Home,
  GraduationCap,
  Monitor,
  Languages,
} from "lucide-react";

interface Course {
  CourseId: number;
  CourseName: string;
  CourseDuration?: string;
  CourseFees?: string | number;
  CoursePoster?: string | null;
}

type CourseCategoryKey =
  | "tuition-courses"
  | "computer-courses"
  | "language-courses";



export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const isAuthenticated = !!user;

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [showCoursesMenu, setShowCoursesMenu] = useState(false);
  const [showAboutMenu, setShowAboutMenu] = useState(false);
const [activeCourseCategory, setActiveCourseCategory] =
  useState<CourseCategoryKey>("tuition-courses");
  
  // Animation states
  const [isSwitchingCategory, setIsSwitchingCategory] = useState(false);
  const [coursesListKey, setCoursesListKey] = useState(0);

  
const [courses, setCourses] = useState<Record<CourseCategoryKey, Course[]>>({
  "tuition-courses": [],
  "computer-courses": [],
  "language-courses": []
});


  const [loadingCourses, setLoadingCourses] = useState(false);

const categorizeCourses = (
  courseList: Course[]
): Record<CourseCategoryKey, Course[]> => {

  const categorized: Record<CourseCategoryKey, Course[]> = {
    "tuition-courses": [],
    "computer-courses": [],
    "language-courses": []
  };

  courseList.forEach((course: Course) => {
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
      categorized["computer-courses"].push(course);
    }
    else if (
      title.includes("english") ||
      title.includes("german") ||
      title.includes("french") ||
      title.includes("speaking") ||
      title.includes("language")
    ) {
      categorized["language-courses"].push(course);
    }
    else {
      categorized["tuition-courses"].push(course);
    }
  });

  return categorized;
};

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        setLoadingCourses(true);
        const res = await fetch("/api/public/onweb");
        const data = await res.json();
        const categorizedCourses = categorizeCourses(data);
        setCourses(categorizedCourses);
      } catch (error) {
        console.error("Error fetching courses:", error);
      } finally {
        setLoadingCourses(false);
      }
    };

    fetchCourses();
  }, []);

  const [isScrolled, setIsScrolled] = useState(false);

  const isAdminRoute = pathname?.startsWith("/admin");
  const isTeacherRoute = pathname?.startsWith("/teacher");
  const isStudentRoute = pathname?.startsWith("/student");
  const isDashboardRoute = isAdminRoute || isTeacherRoute || isStudentRoute;

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus when clicking outside
useEffect(() => {
  const handleClickOutside = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;

    if (!target) return;

    if (!target.closest(".user-menu") && showUserMenu) {
      setShowUserMenu(false);
    }

    if (!target.closest(".courses-menu") && showCoursesMenu) {
      setShowCoursesMenu(false);
    }

    if (!target.closest(".about-menu") && showAboutMenu) {
      setShowAboutMenu(false);
    }
  };

  document.addEventListener("mousedown", handleClickOutside);
  return () => document.removeEventListener("mousedown", handleClickOutside);
}, [showUserMenu, showCoursesMenu, showAboutMenu]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

const handleCourseClick = (courseId: number) => {
    router.push(`/courses/${courseId}`);
    setShowCoursesMenu(false);
    setShowMobileMenu(false);
  };

const handleAboutNavigation = (route: string) => {
    router.push(route);
    setShowAboutMenu(false);
    setShowMobileMenu(false);
  };

const handleCourseCategorySelect = (category: CourseCategoryKey) => {
    if (activeCourseCategory === category) return;
    
    // Trigger category switch animation
    setIsSwitchingCategory(true);
    setCoursesListKey(prev => prev + 1); // Force re-render for animation
    
    setTimeout(() => {
      setActiveCourseCategory(category);
      setTimeout(() => {
        setIsSwitchingCategory(false);
      }, 50);
    }, 150);
  };

 const courseCategories: {
  key: CourseCategoryKey;
  label: string;
icon: React.ReactNode;
  description: string;
}[] = [
  {
    key: "tuition-courses",
    label: "Tuition Courses",
    icon: <GraduationCap size={16} />,
    description: "Academic excellence programs"
  },
  {
    key: "computer-courses",
    label: "Computer Courses",
    icon: <Monitor size={16} />,
    description: "Technology and IT programs"
  },
  {
    key: "language-courses",
    label: "Language Courses",
    icon: <Languages size={16} />,
    description: "Language proficiency programs"
  },
];

  const aboutMenuItems = [
    { label: "About Institution", route: "/about" },
    { label: "Gallery", route: "/about/#gallery" },
    { label: "Founder's Message", route: "/about/#founders-message" },
    { label: "Core Concepts", route: "/about/#core-concepts" },
    { label: "Our Mission & Vision", route: "/about/#mission-vision" },
    { label: "Faculty", route: "/about/#faculty" },
    { label: "Achievements", route: "/about/#achievements" },
  ];

  // Main navigation links (visible for non-dashboard routes)
  const mainNavigationLinks = [
    { label: "Home", route: "/", icon: <Home size={16} /> },
    {
      label: "Courses",
      hasDropdown: true,
      icon: <BookOpen size={16} />,
      onClick: () => setShowCoursesMenu(!showCoursesMenu),
    },
    {
      label: "About",
      hasDropdown: true,
      icon: <Users size={16} />,
      onClick: () => setShowAboutMenu(!showAboutMenu),
    },
    { label: "Contact Us", route: "/contact", icon: <Phone size={16} /> },
  ];

  // Dashboard links based on role
  const getDashboardLink = () => {
    if (!user) return null;

    switch (user.role) {
      case "admin":
        return { label: "Admin Dashboard", route: "/admin/dashboard" };
      case "teacher":
        return { label: "Teacher Dashboard", route: "/teacher/dashboard" };
      case "student":
        return { label: "Student Dashboard", route: "/student/dashboard" };
      default:
        return null;
    }
  };

  const dashboardLink = getDashboardLink();

  return (
    <>
      <nav className={`h-[72px] flex justify-between items-center px-4 md:px-6 border-b bg-white fixed w-full top-0 z-50 transition-all duration-300 ${isScrolled ? "shadow-lg" : "shadow-sm"
        }`}>
        {/* Left Section: Logo & Menu Toggle */}
        <div className="flex items-center gap-4">
          {/* Mobile menu toggle for non-dashboard routes */}
          {!isDashboardRoute && (
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-all duration-200 hover:scale-105"
              aria-label="Toggle menu"
            >
              {showMobileMenu ? <X size={20} /> : <Menu size={20} />}
            </button>
          )}

          {/* Dashboard menu toggle for dashboard routes */}
          {isDashboardRoute && (
            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-all duration-200 hover:scale-105"
              aria-label="Toggle dashboard menu"
            >
              {showMobileMenu ? <X size={20} /> : <Menu size={20} />}
            </button>
          )}

          <div
            className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity duration-200 group"
            onClick={() => router.push("/")}
          >
            <div className="relative overflow-hidden rounded-lg transition-transform duration-300 group-hover:scale-105">
              <Image
                src="/logo2.png"
                alt="CITN Logo"
                width={40}
                height={40}
                className="object-contain"
              />
            </div>
            <div className="hidden sm:block font-semibold leading-tight text-gray-900 transition-all duration-300 group-hover:text-blue-600">
              <span className="text-sm">Centre For Information</span>
              <br />
              <span className="text-xs text-gray-600 group-hover:text-blue-500 transition-colors">
                Technology And Network
              </span>
            </div>
          </div>
        </div>

        {/* Center Section: Navigation Links (Desktop - for non-dashboard routes) */}
        {!isDashboardRoute && (
          <div className="hidden lg:flex items-center justify-center gap-6 flex-1 px-8">
            {mainNavigationLinks.map((link) => (
              <div key={link.label} className="relative">
                {link.route ? (
                  <button
                    onClick={() => router.push(link.route)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 transition-all duration-300 ${pathname === link.route
                        ? "text-blue-600 font-medium bg-blue-50 scale-105"
                        : "text-gray-700 hover:text-blue-600 hover:scale-105"
                      }`}
                  >
                    <span className="transition-transform duration-300 group-hover:rotate-12">
                      {link.icon}
                    </span>
                    <span>{link.label}</span>
                  </button>
                ) : (
                  <button
                    onClick={link.onClick}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-50 transition-all duration-300 ${(link.label === "Courses" && showCoursesMenu) ||
                        (link.label === "About" && showAboutMenu)
                        ? "text-blue-600 font-medium bg-blue-50 scale-105"
                        : "text-gray-700 hover:text-blue-600 hover:scale-105"
                      }`}
                  >
                    <span className="transition-transform duration-300 group-hover:rotate-12">
                      {link.icon}
                    </span>
                    <span>{link.label}</span>
                    <ChevronDown 
                      size={16} 
                      className={`ml-1 transition-transform duration-300 ${(link.label === "Courses" && showCoursesMenu) ||
                          (link.label === "About" && showAboutMenu)
                          ? "rotate-180"
                          : ""
                        }`}
                    />
                  </button>
                )}

                {/* Courses Dropdown */}
                {link.label === "Courses" && showCoursesMenu && (
                  <div className="courses-menu absolute top-full left-0 mt-2 w-[700px] bg-white rounded-xl shadow-2xl border overflow-hidden z-50 animate-in slide-in-from-top-5 duration-300">
                    <div className="flex h-96">
                      {/* Left: Course Categories */}
                      <div className="w-1/3 border-r bg-gradient-to-b from-gray-50 to-white p-4">
                        <h3 className="font-semibold text-gray-900 mb-4 text-sm uppercase tracking-wider">
                          Course Categories
                        </h3>
                        <div className="space-y-2">
                          {courseCategories.map((category) => (
                            <button
                              key={category.key}
                              onClick={() => handleCourseCategorySelect(category.key)}
                              className={`w-full text-left p-3 rounded-lg transition-all duration-300 transform ${activeCourseCategory === category.key
                                  ? "bg-white shadow-lg border border-blue-100 text-blue-600 scale-[1.02] translate-x-1"
                                  : "hover:bg-gray-100 text-gray-700 hover:translate-x-1 hover:shadow-md"
                                }`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg transition-all duration-300 ${activeCourseCategory === category.key
                                    ? "bg-gradient-to-br from-blue-50 to-blue-100 text-blue-600 shadow-inner"
                                    : "bg-gray-100 text-gray-600 group-hover:bg-gray-200"
                                  }`}>
                                  {category.icon}
                                </div>
                                <div className="overflow-hidden">
                                  <div className="font-medium text-sm transition-all duration-300">
                                    {category.label}
                                  </div>
                                  <div className="text-xs text-gray-500 truncate transition-all duration-300">
                                    {category.description}
                                  </div>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Right: Courses List with Animation */}
                      <div className="w-2/3 p-6 overflow-y-auto">
                        <div className="flex justify-between items-center mb-6">
                          <div className="overflow-hidden">
                            <h3 className="font-bold text-gray-900 text-lg transition-all duration-300 transform">
                              {courseCategories.find(c => c.key === activeCourseCategory)?.label}
                            </h3>
                            <p className="text-sm text-gray-500 mt-1 transition-all duration-300">
                              {courseCategories.find(c => c.key === activeCourseCategory)?.description}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              router.push("/courses");
                              setShowCoursesMenu(false);
                            }}
                            className="text-sm text-blue-600 hover:text-blue-800 font-medium transition-all duration-300 hover:scale-105 hover:translate-x-1"
                          >
                            View All →
                          </button>
                        </div>
                        
                        {/* Animated Courses List */}
                        <div key={`${activeCourseCategory}-${coursesListKey}`} 
                          className={`grid grid-cols-1 gap-3 transition-all duration-300 ${isSwitchingCategory ? 'opacity-0 scale-95' : 'opacity-100 scale-100'}`}>
                          {loadingCourses ? (
                            <div className="text-center py-10 text-gray-500">
                              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                              Loading courses...
                            </div>
                          ) : courses[activeCourseCategory]?.length === 0 ? (
                            <div className="text-center py-10 text-gray-500 animate-pulse">
                              <BookOpen className="mx-auto mb-2 opacity-50" size={24} />
                              No courses available
                            </div>
                          ) : (
courses[activeCourseCategory]?.map((course: Course, index: number) => (
                              <div
                                key={course.CourseId}
                                className="group p-4 rounded-lg border hover:border-blue-300 hover:bg-gradient-to-r from-blue-50 to-white transition-all duration-300 cursor-pointer transform hover:scale-[1.02] hover:shadow-lg"
                                onClick={() => handleCourseClick(course.CourseId)}
                                style={{
                                  animationDelay: `${index * 50}ms`,
                                  animation: `slideInRight 0.3s ease-out ${index * 50}ms both`
                                }}
                              >
                                <style jsx>{`
                                  @keyframes slideInRight {
                                    from {
                                      opacity: 0;
                                      transform: translateX(20px);
                                    }
                                    to {
                                      opacity: 1;
                                      transform: translateX(0);
                                    }
                                  }
                                `}</style>
                                <div className="flex items-center gap-4">
                                  {/* COURSE POSTER with Animation */}
                                  <div className="relative w-16 h-16 rounded-lg overflow-hidden border bg-gray-100 flex-shrink-0 group-hover:shadow-md transition-all duration-300">
                                    <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                                    <img
                                      src={
                                        course.CoursePoster
                                          ? `${process.env.NEXT_PUBLIC_API_URL}/images/courses/${course.CoursePoster}`
                                          : "/placeholder.png"
                                      }
                                      alt={course.CourseName}
                                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                  onError={(e) => {
  (e.target as HTMLImageElement).src = "/placeholder.png";
}}

                                    />
                                  </div>

                                  {/* COURSE DETAILS */}
                                  <div className="flex-1 overflow-hidden">
                                    <h4 className="font-semibold text-gray-900 group-hover:text-blue-700 transition-colors duration-300 truncate">
                                      {course.CourseName}
                                    </h4>

                                    {course.CourseDuration && (
                                      <p className="text-sm text-gray-500 mt-1 transition-colors duration-300 group-hover:text-blue-600">
                                        Duration: {course.CourseDuration}
                                      </p>
                                    )}
                                    
                                    {course.CourseFees && (
                                      <p className="text-sm font-medium text-gray-700 mt-1 transition-colors duration-300 group-hover:text-green-600">
                                        Fees: {course.CourseFees}
                                      </p>
                                    )}
                                  </div>

                                  {/* ACTION BADGE with Animation */}
                                  <div className="text-xs bg-gradient-to-r from-gray-100 to-gray-50 group-hover:from-blue-100 group-hover:to-blue-50 text-gray-600 group-hover:text-blue-600 px-3 py-1.5 rounded-full font-medium transition-all duration-300 group-hover:shadow-sm group-hover:translate-x-1">
                                    Enroll Now
                                  </div>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                        
                        <div className="mt-6 pt-6 border-t">
                          <button
                            onClick={() => {
                              router.push("/courses");
                              setShowCoursesMenu(false);
                            }}
                            className="w-full py-3 bg-gradient-to-r from-gray-900 to-gray-800 text-white rounded-lg font-medium hover:from-gray-800 hover:to-gray-700 transition-all duration-300 transform hover:scale-[1.02] hover:shadow-lg active:scale-95"
                          >
                            Browse All Courses
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* About Dropdown */}
                {link.label === "About" && showAboutMenu && (
                  <div className="about-menu absolute top-full left-0 mt-2 w-64 bg-white rounded-xl shadow-2xl border py-2 z-50 animate-in slide-in-from-top-5 duration-300">
                    {aboutMenuItems.map((item, index) => (
                      <button
                        key={item.label}
                        onClick={() => handleAboutNavigation(item.route)}
                        className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gradient-to-r from-gray-50 to-white hover:text-blue-600 transition-all duration-300 transform hover:translate-x-1 flex items-center gap-3"
                        style={{
                          animationDelay: `${index * 50}ms`,
                          animation: `fadeInUp 0.3s ease-out ${index * 50}ms both`
                        }}
                      >
                        <style jsx>{`
                          @keyframes fadeInUp {
                            from {
                              opacity: 0;
                              transform: translateY(10px);
                            }
                            to {
                              opacity: 1;
                              transform: translateY(0);
                            }
                          }
                        `}</style>
                        <Users size={14} className="transition-transform duration-300 group-hover:scale-110" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Center Section: Dashboard Title (for dashboard routes) */}
        {isDashboardRoute && (
          <div className="hidden lg:flex items-center justify-center flex-1">
            <div className="text-center">
              <h1 className="font-semibold text-gray-900 text-lg animate-pulse">
                {user?.role === "admin" && "Admin Dashboard"}
                {user?.role === "teacher" && "Teacher Dashboard"}
                {user?.role === "student" && "Student Dashboard"}
              </h1>
              <p className="text-sm text-gray-500 transition-all duration-300 hover:text-blue-600">
                Welcome back, {user?.UserName}
              </p>
            </div>
          </div>
        )}

        {/* Right Section: Notifications & User Menu */}
        <div className="flex items-center gap-3">
       

          {/* User Info & Dropdown */}
          {isAuthenticated && user && (
            <div className="relative user-menu">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-all duration-300 hover:scale-105"
                aria-label="User menu"
              >
                <div className="relative w-8 h-8 bg-gradient-to-br from-blue-100 to-blue-200 rounded-full flex items-center justify-center overflow-hidden group">
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-200 to-blue-300 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
                  <User size={16} className="text-blue-600 relative z-10" />
                </div>
                <div className="hidden sm:block text-left">
                  <p className="text-sm font-medium transition-colors duration-300 group-hover:text-blue-600">
                    {user.UserName}
                  </p>
                  <p className="text-xs text-gray-500 capitalize transition-colors duration-300 group-hover:text-blue-500">
                    {user.role}
                  </p>
                </div>
                <ChevronDown
                  size={16}
                  className={`text-gray-500 transition-all duration-300 ${showUserMenu ? "rotate-180 scale-110" : "group-hover:rotate-180"
                    }`}
                />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-2xl border py-2 z-50 animate-in slide-in-from-top-5 duration-300">
                  <div className="px-4 py-3 border-b">
                    <p className="text-sm font-medium">{user.UserName}</p>
                    <p className="text-xs text-gray-500 capitalize">{user.role}</p>
                  </div>

                  {dashboardLink && (
                    <button
                      onClick={() => {
                        router.push(dashboardLink.route);
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gradient-to-r from-gray-50 to-white hover:text-blue-600 transition-all duration-300 transform hover:translate-x-1 flex items-center gap-3"
                    >
                      <Settings size={14} className="transition-transform duration-300 group-hover:rotate-90" />
                      {dashboardLink.label}
                    </button>
                  )}

                  <div className="border-t my-1"></div>

                  <button
                    onClick={handleLogout}
                    className="w-full text-left px-4 py-3 text-sm hover:bg-gradient-to-r from-red-50 to-white text-red-600 hover:text-red-700 transition-all duration-300 transform hover:translate-x-1 flex items-center gap-3"
                  >
                    <LogOut size={14} className="transition-transform duration-300 group-hover:-translate-x-1" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          )}

          {!isAuthenticated && (
            <>
              <button
                onClick={() => router.push("/login")}
                className="hidden sm:block px-4 py-2 rounded-lg font-medium text-white bg-gradient-to-r from-gray-900 to-gray-800 hover:from-gray-800 hover:to-gray-700 transition-all duration-300 transform hover:scale-105 hover:shadow-lg active:scale-95 text-sm"
              >
                Login
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Mobile Menu Overlay (for non-dashboard routes) */}
      {showMobileMenu && !isDashboardRoute && (
        <div className="lg:hidden fixed inset-0 z-40">
          {/* Backdrop with animation */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setShowMobileMenu(false)}
          ></div>
          
          {/* Mobile Menu Panel */}
          <div className="fixed inset-y-0 left-0 w-80 bg-white shadow-xl overflow-y-auto animate-in slide-in-from-left duration-300">
            <div className="p-6">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className="relative overflow-hidden rounded-lg transition-transform duration-300 hover:scale-105">
                    <Image
                      src="/logo2.png"
                      alt="CITN Logo"
                      width={40}
                      height={40}
                    />
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 text-sm">
                      Centre For Information
                    </div>
                    <div className="text-xs text-gray-600">
                      Technology And Network
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setShowMobileMenu(false)}
                  className="p-2 rounded-lg hover:bg-gray-100 transition-all duration-200 hover:scale-110 hover:rotate-90"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Mobile Navigation Links */}
              <nav className="space-y-2">
                {mainNavigationLinks.map((link, index) => (
                  <div key={link.label} 
                    style={{ animationDelay: `${index * 100}ms` }}
                    className="animate-in slide-in-from-left duration-300"
                  >
                    {link.route ? (
                      <button
                        onClick={() => {
                          router.push(link.route);
                          setShowMobileMenu(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gradient-to-r from-gray-50 to-white text-gray-700 transition-all duration-300 transform hover:translate-x-2"
                      >
                        <span className="transition-transform duration-300 group-hover:rotate-12">
                          {link.icon}
                        </span>
                        <span>{link.label}</span>
                      </button>
                    ) : (
                      <div>
                        <button
                          onClick={() => {
                            if (link.label === "Courses") {
                              setShowCoursesMenu(!showCoursesMenu);
                              setShowAboutMenu(false);
                            } else if (link.label === "About") {
                              setShowAboutMenu(!showAboutMenu);
                              setShowCoursesMenu(false);
                            }
                          }}
                          className="w-full flex items-center justify-between px-4 py-3 rounded-lg hover:bg-gradient-to-r from-gray-50 to-white text-gray-700 transition-all duration-300"
                        >
                          <div className="flex items-center gap-3">
                            <span className="transition-transform duration-300 group-hover:rotate-12">
                              {link.icon}
                            </span>
                            <span>{link.label}</span>
                          </div>
                          <ChevronDown
                            size={16}
                            className={`transition-transform duration-300 ${(link.label === "Courses" && showCoursesMenu) ||
                                (link.label === "About" && showAboutMenu)
                                ? "rotate-180"
                                : ""
                              }`}
                          />
                        </button>

                        {/* Mobile Courses Submenu */}
                        {link.label === "Courses" && showCoursesMenu && (
                          <div className="ml-8 mt-2 space-y-2 animate-in slide-in-from-left duration-300">
                            {courseCategories.map((category, catIndex) => (
                              <button
                                key={category.key}
                                onClick={() => {
                                  setActiveCourseCategory(category.key);
                                  // Navigate to courses page with filter
router.push(`/courses?category=${category.key as CourseCategoryKey}`);
                                  setShowMobileMenu(false);
                                }}
                                className="w-full flex items-center gap-3 px-4 py-2 rounded-lg hover:bg-gradient-to-r from-blue-50 to-white text-gray-600 transition-all duration-300 transform hover:translate-x-2"
                                style={{ animationDelay: `${catIndex * 50}ms` }}
                              >
                                <span className="transition-transform duration-300 group-hover:scale-110">
                                  {category.icon}
                                </span>
                                <span>{category.label}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Mobile About Submenu */}
                        {link.label === "About" && showAboutMenu && (
                          <div className="ml-8 mt-2 space-y-2 animate-in slide-in-from-left duration-300">
                            {aboutMenuItems.slice(0, 4).map((item, itemIndex) => (
                              <button
                                key={item.label}
                                onClick={() => handleAboutNavigation(item.route)}
                                className="w-full text-left px-4 py-2 rounded-lg hover:bg-gradient-to-r from-gray-50 to-white text-gray-600 transition-all duration-300 transform hover:translate-x-2"
                                style={{ animationDelay: `${itemIndex * 50}ms` }}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </nav>

              {/* Mobile Auth Buttons */}
              {!isAuthenticated && (
                <div className="mt-8 space-y-3 animate-in slide-in-from-left duration-500">
                  <button
                    onClick={() => {
                      router.push("/login");
                      setShowMobileMenu(false);
                    }}
                    className="w-full py-3 rounded-lg font-medium text-white bg-gradient-to-r from-gray-900 to-gray-800 hover:from-gray-800 hover:to-gray-700 transition-all duration-300 transform hover:scale-105 hover:shadow-lg active:scale-95"
                  >
                    Login
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Dashboard Menu (for dashboard routes) */}
      {showMobileMenu && isDashboardRoute && (
        <div className="lg:hidden fixed inset-0 z-40">
          {/* Backdrop with animation */}
          <div 
            className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in duration-300"
            onClick={() => setShowMobileMenu(false)}
          ></div>
          
          <div className="fixed inset-y-0 left-0 w-64 bg-white shadow-xl p-6 animate-in slide-in-from-left duration-300">
            <div className="flex items-center justify-between mb-8">
              <h2 className="font-semibold text-gray-900 animate-pulse">
                {user?.role === "admin" && "Admin Menu"}
                {user?.role === "teacher" && "Teacher Menu"}
                {user?.role === "student" && "Student Menu"}
              </h2>
              <button
                onClick={() => setShowMobileMenu(false)}
                className="p-2 rounded-lg hover:bg-gray-100 transition-all duration-200 hover:scale-110 hover:rotate-90"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="space-y-2">
              <button
                onClick={() => {
                  router.push("/");
                  setShowMobileMenu(false);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gradient-to-r from-gray-50 to-white text-gray-700 transition-all duration-300 transform hover:translate-x-2"
              >
                <Home size={18} className="transition-transform duration-300 group-hover:rotate-12" />
                Home
              </button>

              {dashboardLink && (
                <button
                  onClick={() => {
                    router.push(dashboardLink.route);
                    setShowMobileMenu(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gradient-to-r from-blue-50 to-white text-gray-700 transition-all duration-300 transform hover:translate-x-2"
                >
                  <Settings size={18} className="transition-transform duration-300 group-hover:rotate-90" />
                  Dashboard
                </button>
              )}

              <div className="pt-4 mt-4 border-t">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gradient-to-r from-red-50 to-white text-red-600 transition-all duration-300 transform hover:translate-x-2"
                >
                  <LogOut size={18} className="transition-transform duration-300 group-hover:-translate-x-1" />
                  Logout
                </button>
              </div>
            </nav>
          </div>
        </div>
      )}
    </>
  );
}