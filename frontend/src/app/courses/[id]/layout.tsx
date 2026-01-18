import type { Metadata } from "next";
import Script from "next/script";

type Props = {
  params: Promise<{ id: string }>;
};

async function getCourse(id: string) {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/public/courses/${id}`,
      { cache: "no-store" }
    );

    return res.json();
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const course = await getCourse(id);

  if (!course) {
    return {
      title: "Course Not Found – CITN Institute",
    };
  }

  return {
    title: `${course.CourseName} – Course at CITN Institute`,
    description:
      course.CourseDescription ||
      `Join ${course.CourseName} course at CITN Institute, South Delhi with practical training.`,

    openGraph: {
      title: `${course.CourseName} – CITN Institute`,
      description: course.CourseDescription,
      url: `https://citn.in/courses/${id}`,
      images: [
        {
          url: `https://citn.in/images/courses/${course.CoursePoster}`,
          width: 1200,
          height: 630,
          alt: course.CourseName,
        },
      ],
    },

    alternates: {
      canonical: `https://citn.in/courses/${id}`,
    },
  };
}

export default async function CourseLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const course = await getCourse(id);

  if (!course) return <>{children}</>;

  const courseSchema = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.CourseName,
    description: course.CourseDescription,
    provider: {
      "@type": "Organization",
      name: "CITN Institute",
      url: "https://citn.in",
    },
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://citn.in",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Courses",
        item: "https://citn.in/courses",
      },
      {
        "@type": "ListItem",
        position: 3,
        name: course.CourseName,
        item: `https://citn.in/courses/${id}`,
      },
    ],
  };

  return (
    <>
      <Script
        id="course-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(courseSchema) }}
      />

      <Script
        id="breadcrumb-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      {children}
    </>
  );
}
