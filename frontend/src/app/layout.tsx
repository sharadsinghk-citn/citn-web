import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "./provider";
import Navbar from "@/components/Navbar";
import { AuthProvider } from "@/context/AuthContext";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import "./globals.css";
import Footer from "@/components/Footer";

export const metadata: Metadata = {
  title: "CITN - Centre for Information Technology and Network",
  description: "Premium Computer Coaching Institute in Delhi. Trusted Since 2009 • Founded 2006.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>

          <AuthProvider>
        <Providers>
          <Navbar />
          <ToastContainer position="top-right" autoClose={3000} />
          {children}
          </Providers>
        <Footer />
          </AuthProvider>
      </body>
    </html>
  );
}