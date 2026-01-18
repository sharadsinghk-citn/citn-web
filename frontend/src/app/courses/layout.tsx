import type { Metadata } from "next";
import Script from "next/script";

export const metadata: Metadata = {
  title: "Computer Courses in South Delhi – CITN Institute",
  description:
    "Explore job-oriented computer courses at CITN Institute in Asola Fatehpur Beri, South Delhi. Learn Tally, Graphic Design, Web Development, English Speaking and more with practical training.",

  keywords: [
    "computer courses in south delhi",
    "computer institute in asola fatehpur beri",
    "tally course in mehrauli",
    "graphic design course delhi",
    "web development course south delhi",
    "best computer institute in delhi",
    "computer classes near me",
    "CITN courses",
  ],

  openGraph: {
    title: "Computer Courses in South Delhi – CITN Institute",
    description:
      "Browse industry-relevant computer courses with practical training and expert mentors at CITN Institute, Asola Fatehpur Beri.",
    url: "https://citn.in/courses",
    siteName: "CITN Institute",
    images: [
      {
        url: "https://citn.in/logo2.png",
        width: 1200,
        height: 630,
        alt: "CITN Institute Courses",
      },
    ],
    locale: "en_IN",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "Computer Courses – CITN Institute South Delhi",
    description:
      "Find the best job-oriented computer courses in South Delhi with practical learning and certifications.",
    images: ["https://citn.in/logo2.png"],
  },

  alternates: {
    canonical: "https://citn.in/courses",
  },
};

export default function CoursesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "CITN Institute Courses",
    description:
      "List of professional computer courses offered by CITN Institute in South Delhi.",
    url: "https://citn.in/courses",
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
    ],
  };

  return (
    <>
      <Script
        id="courses-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />

      <Script
        id="courses-breadcrumb"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      {children}
    </>
  );
}
