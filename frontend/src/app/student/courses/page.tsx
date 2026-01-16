"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  User,
  Clock,
  Calendar,
  Eye,
  FileText,
  Download,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";

interface Course {
  CourseId: number;
  CourseName: string;
  InstructorName?: string;
  CourseDuration?: string;
  StartDate?: string;
  Progress?: number;
  Status?: "Active" | "Completed" | "Upcoming";
  TotalResources?: number;
  TotalAssignments?: number;
}

export default function MyCoursesPage() {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCourses();
  }, []);

  const fetchCourses = async () => {
    try {
      const res = await fetch("/api/student/my/courses", {
        credentials: "include",
      });

      if (res.ok) {
        const data = await res.json();
        setCourses(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Failed to fetch courses:", err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <CoursesSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Courses</h1>
        <p className="text-gray-600 mt-1">
          {courses.length} enrolled course{courses.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Courses List */}
      <div className="grid grid-cols-3 gap-4">
        {courses.map((course) => (
          <Card
            key={course.CourseId}
            className="hover:shadow-md transition-shadow"
          >
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                {/* Left */}
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold text-gray-900">
                    {course.CourseName}
                  </h3>

                  <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600">
                    <div className="flex items-center gap-1">
                      <User className="h-4 w-4" />
                      <span>{course.InstructorName ?? "Instructor"}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Clock className="h-4 w-4" />
                      <span>{course.CourseDuration ?? "—"}</span>
                    </div>

                    {course.StartDate && (
                      <div className="flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        <span>
                          {new Date(course.StartDate).getFullYear()}
                        </span>
                      </div>
                    )}
                  </div>

                  {course.Progress !== undefined && (
                    <div className="mt-3 space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Progress</span>
                        <span className="font-medium">
                          {course.Progress}%
                        </span>
                      </div>
                      <Progress value={course.Progress} className="h-2" />
                    </div>
                  )}

                  
                </div>

                {/* Right */}
                <div className="flex flex-col items-start md:items-end gap-2">
                  {course.Status && (
                    <Badge>
                      {course.Status}
                    </Badge>
                  )}

                  <Button
                    className="gap-2"
                    onClick={() =>
                      router.push(`/student/courses/${course.CourseId}`)
                    }
                  >
                    <Eye className="h-4 w-4" />
                    View Course
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {courses.length === 0 && (
          <Card className="py-12 text-center">
            <CardContent>
              <BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900">
                No courses found
              </h3>
              <p className="text-gray-600 mt-1">
                You are not enrolled in any courses yet.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

/* ---------------- Skeleton ---------------- */

function CoursesSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-4 w-32" />

      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-32 w-full" />
      ))}
    </div>
  );
}
