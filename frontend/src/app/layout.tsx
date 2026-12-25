import type { Metadata } from "next";
import { Providers } from "./provider";
import { AuthProvider } from "@/context/AuthContext";
import { ToastContainer } from "react-toastify";
import AppLayoutWrapper from "@/components/AppLayoutWrapper";

import "react-toastify/dist/ReactToastify.css";

import "./globals.css";
import "@/styles/christmas.css";

export const metadata: Metadata = {
  title: {
    default: "CITN Institute – Best Computer Institute in Asola Fatehpur Beri, South Delhi",
    template: "%s | CITN Institute South Delhi",
  },

  description:
    "CITN Institute is a leading computer training center in Asola Fatehpur Beri, Mehrauli, South Delhi. Offering practical computer courses, Tally, graphic design, web development, English speaking with expert trainers since 2009.",

  keywords: [
    "computer institute in asola fatehpur beri",
    "computer classes in mehrauli",
    "best computer institute south delhi",
    "CITN institute delhi",
    "computer course in south delhi",
    "tally course asola",
    "english speaking course mehrauli",
    "computer training center delhi",
  ],

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },

  icons: {
    icon: [
      { url: "/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-48x48.png", sizes: "48x48", type: "image/png" },
      { url: "/icons/favicon-64x64.png", sizes: "64x64", type: "image/png" },
      { url: "/icons/favicon-128x128.png", sizes: "128x128", type: "image/png" },
      { url: "/icons/favicon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/favicon-256x256.png", sizes: "256x256", type: "image/png" },
      { url: "/icons/favicon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/favicon-180x180.png",
  },

  openGraph: {
    title: "CITN Institute – Computer Training Center in South Delhi",
    description:
      "Trusted computer institute in Asola Fatehpur Beri providing practical job-oriented courses since 2009.",
    url: "https://citn.in",
    siteName: "CITN Institute",
    locale: "en_IN",
    type: "website",
    images: [
      {
        url: "/icons/favicon-512x512.png",
        width: 512,
        height: 512,
        alt: "CITN Institute Logo",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "CITN Institute – Best Computer Institute in South Delhi",
    description:
      "Join CITN Institute for practical computer courses in Asola Fatehpur Beri, Mehrauli.",
    images: ["/icons/favicon-512x512.png"],
  },

  alternates: {
    canonical: "https://citn.in",
  },

other: {
  "google-site-verification": process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || "",
  "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION || "",
},
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        {/* Organization Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "EducationalOrganization",
              name: "CITN Institute",
              url: "https://citn.in",
              logo: "https://citn.in/icons/favicon-512x512.png",
              sameAs: [
                "https://www.facebook.com/citninstitute",
                "https://www.instagram.com/citninstitute",
              ],
              address: {
                "@type": "PostalAddress",
                streetAddress: "Zhenda Colony, Asola Fatehpur Beri",
                addressLocality: "Mehrauli",
                addressRegion: "South Delhi",
                postalCode: "110074",
                addressCountry: "IN",
              },
              telephone: "+91-9911011767",
              description:
                "CITN Institute is a trusted computer training center in Asola Fatehpur Beri providing job-oriented IT education since 2009.",
            }),
          }}
        />

        {/* Sitelinks Search Box Schema */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "CITN Institute",
              url: "https://citn.in",
              potentialAction: {
                "@type": "SearchAction",
                target: "https://citn.in/courses?search={search_term_string}",
                "query-input": "required name=search_term_string",
              },
            }),
          }}
        />
      </head>

      <body className="font-sans" suppressHydrationWarning>
        <AuthProvider>
          <Providers>
            <AppLayoutWrapper>
              <ToastContainer position="top-right" autoClose={3000} />
              {children}
            </AppLayoutWrapper>
          </Providers>
        </AuthProvider>
      </body>
    </html>
  );
}
