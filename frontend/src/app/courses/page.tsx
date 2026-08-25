import { Suspense } from "react";
import CoursesBrowser from "./CoursesBrowser";

export default function CoursesPage() {
  return (
    <Suspense
      fallback={
        <main className="page-wrap pt-32">
          <p className="text-neutral-500">Loading courses...</p>
        </main>
      }
    >
      <CoursesBrowser />
    </Suspense>
  );
}
