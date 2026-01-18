"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { useEffect } from "react";

export default function NotFoundPage() {

  // Mark this page as 404 for layout detection
  useEffect(() => {
    document.body.setAttribute("data-not-found", "true");

    return () => {
      document.body.removeAttribute("data-not-found");
    };
  }, []);

  return (
    <section className="relative w-full mt-20 mb-20 bg-white max-h-full flex items-center">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 md:py-16 lg:py-20">

        <div className="grid grid-cols-1 lg:grid-cols-1 gap-8 md:gap-12 items-center">

          {/* LEFT CONTENT */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="text-center lg:text-left"
          >
            <h1 className="
              text-5xl sm:text-6xl md:text-7xl lg:text-8xl
              font-extrabold text-gray-900
            ">
              4<span className="text-amber-500">0</span>4
            </h1>

            <h2 className="
              mt-4
              text-xl sm:text-2xl md:text-3xl
              font-bold text-gray-800
            ">
              Oops! Page Not Found
            </h2>

            <p className="
              mt-4 md:mt-6 
              max-w-xl mx-auto lg:mx-0 
              text-sm sm:text-base md:text-lg 
              text-gray-600 leading-relaxed
            ">
              Looks like this page took an unexpected leave from class!  
              Don’t worry – even the best students get lost sometimes.
            </p>

            <div className="
              mt-6 md:mt-8 
              flex flex-wrap justify-center lg:justify-start 
              gap-4 md:gap-6
            ">
              {[
                { label: "Courses", link: "/courses" },
                { label: "Student Login", link: "/student/login" },
                { label: "Verify Certificate", link: "/verify" }
              ].map((item, i) => (
                <Link
                  key={i}
                  href={item.link}
                  className="text-sm text-amber-600 hover:text-amber-700 font-medium"
                >
                  {item.label}
                </Link>
              ))}
            </div>

            <div className="mt-6 md:mt-10 flex flex-wrap gap-4 justify-center lg:justify-start">
              <Link href="/">
                <Button
                  size="lg"
                  className="
                    px-8 md:px-10 
                    bg-amber-500 hover:bg-amber-600 
                    text-white shadow-md hover:shadow-lg 
                    transition-all
                    text-sm md:text-base
                  "
                >
                  Back to Home
                </Button>
              </Link>

              <Link href="/contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="
                    px-8 md:px-10 
                    border-amber-500 text-amber-600
                    hover:bg-amber-50
                    text-sm md:text-base
                  "
                >
                  Contact Support
                </Button>
              </Link>
            </div>

            <p className="
              mt-6 md:mt-8 
              text-xs sm:text-sm 
              text-gray-500
            ">
              Need help? CITN support team is always here for students.
            </p>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
