import type { Metadata } from "next";
import Script from "next/script";

export const metadata: Metadata = {
  title: "About CITN Institute – Computer Training Center in South Delhi",
  description:
    "CITN Institute in Asola Fatehpur Beri, Mehrauli, South Delhi provides practical computer education since 2006. Trusted by 1000+ students with expert trainers and job-oriented courses.",

  keywords: [
    "CITN Institute",
    "computer institute in Asola",
    "computer center in Fatehpur Beri",
    "computer courses in Mehrauli",
    "best computer institute south delhi",
    "tally course in south delhi",
    "graphic design course delhi",
    "web development institute delhi",
  ],

  openGraph: {
    title: "About CITN Institute – Trusted Computer Training Since 2006",
    description:
      "Leading computer education center in Asola Fatehpur Beri providing job-oriented IT courses with practical training and expert mentors.",
    url: "https://citn.in/about",
    siteName: "CITN Institute",
    images: [
      {
        url: "https://citn.in/logo2.png",
        width: 1200,
        height: 630,
        alt: "CITN Institute Logo",
      },
    ],
    locale: "en_IN",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "About CITN Institute – Computer Training Center",
    description:
      "Learn about CITN Institute – a trusted computer education center in South Delhi offering practical and job-oriented courses.",
    images: ["https://citn.in/logo2.png"],
  },

  alternates: {
    canonical: "https://citn.in/about",
  },
};

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "CITN Institute – Centre for Information Technology and Network",
    url: "https://citn.in",
    logo: "https://citn.in/logo2.png",
    sameAs: [
      "https://www.facebook.com/citn",
      "https://www.instagram.com/citn",
    ],
    address: {
      "@type": "PostalAddress",
      streetAddress: "Asola Fatehpur Beri",
      addressLocality: "New Delhi",
      addressRegion: "Delhi",
      postalCode: "110074",
      addressCountry: "IN",
    },
    description:
      "CITN Institute provides practical computer education, English speaking and professional IT courses in South Delhi since 2006.",
    foundingDate: "2006",
    contactPoint: {
      "@type": "ContactPoint",
      telephone: "+91-9911011767",
      contactType: "customer service",
      areaServed: "IN",
      availableLanguage: ["English", "Hindi"],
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
        name: "About",
        item: "https://citn.in/about",
      },
    ],
  };

  return (
    <>
      <Script
        id="about-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <Script
        id="about-breadcrumb-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      {children}
    </>
  );
}
