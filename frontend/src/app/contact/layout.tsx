import type { Metadata } from "next";
import Script from "next/script";

export const metadata: Metadata = {
  title: "Contact CITN Institute – Computer Training Center in South Delhi",
  description:
    "Get in touch with CITN Institute in Asola Fatehpur Beri, Mehrauli, South Delhi. Call +91 9911011767 for admissions, course details, counseling and support.",

  keywords: [
    "contact CITN",
    "CITN institute contact number",
    "computer institute in asola contact",
    "computer center fatehpur beri contact",
    "CITN address",
    "computer course enquiry delhi",
    "CITN admission enquiry",
    "computer classes near me contact",
  ],

  openGraph: {
    title: "Contact CITN Institute – Admissions & Course Enquiry",
    description:
      "Reach CITN Institute for admissions, computer course details and counseling. Visit us at Asola Fatehpur Beri, South Delhi or call +91 9911011767.",
    url: "https://citn.in/contact",
    siteName: "CITN Institute",
    images: [
      {
        url: "https://citn.in/logo2.png",
        width: 1200,
        height: 630,
        alt: "CITN Institute Contact",
      },
    ],
    locale: "en_IN",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "Contact CITN Institute – South Delhi",
    description:
      "Contact CITN Institute for computer course admissions and counseling. Trusted training center in Asola Fatehpur Beri since 2009.",
    images: ["https://citn.in/logo2.png"],
  },

  alternates: {
    canonical: "https://citn.in/contact",
  },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const localBusinessSchema = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: "CITN Institute – Centre for Information Technology and Network",
    url: "https://citn.in",
    logo: "https://citn.in/logo2.png",
    image: "https://citn.in/logo2.png",
    description:
      "CITN Institute is a computer training center in Asola Fatehpur Beri, Mehrauli, South Delhi offering job-oriented computer courses since 2006.",
    telephone: "+91-9911011767",
    email: "info@citn.in",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Asola Fatehpur Beri",
      addressLocality: "New Delhi",
      addressRegion: "Delhi",
      postalCode: "110074",
      addressCountry: "IN",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: "28.4554309",
      longitude: "77.1814454",
    },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ],
      opens: "09:00",
      closes: "19:00",
    },
    sameAs: [
      "https://www.facebook.com/citn",
      "https://www.instagram.com/citn",
    ],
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
        name: "Contact",
        item: "https://citn.in/contact",
      },
    ],
  };

  const contactPageSchema = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: "Contact CITN Institute",
    description:
      "Contact page of CITN Institute for admissions, course enquiry and counseling in South Delhi.",
    url: "https://citn.in/contact",
  };

  return (
    <>
      <Script
        id="local-business-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(localBusinessSchema),
        }}
      />

      <Script
        id="breadcrumb-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbSchema),
        }}
      />

      <Script
        id="contact-page-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(contactPageSchema),
        }}
      />

      {children}
    </>
  );
}
