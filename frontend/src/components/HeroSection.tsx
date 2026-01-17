"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function HeroSection() {
  return (
    <section className="relative w-full bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 md:pt-16 lg:pt-20 pb-12 md:pb-20">
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-12 items-center">

          {/* LEFT CONTENT */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="text-center lg:text-left"
          >

            {/* Heading */}
            <h1 className="
              text-2xl sm:text-3xl md:text-4xl lg:text-5xl 
              font-extrabold leading-snug md:leading-tight 
              text-gray-900
            ">
              Trusted &{" "}
              <span className="text-amber-500">
                Affordable Education
              </span>{" "}
              Platform
            </h1>

            {/* Description */}
            <p className="
              mt-4 md:mt-6 
              max-w-xl mx-auto lg:mx-0 
              text-sm sm:text-base md:text-lg 
              text-gray-600 leading-relaxed
            ">
              <strong className="font-bold text-gray-900">
                Centre For Information Technology And Network (CITN)
              </strong>{" "}
              has been empowering learners since{" "}
              <strong className="font-bold text-gray-900">2009</strong> with
              computer education, English speaking, and globally recognised
              distance learning programs.
            </p>

            {/* Stats */}
            <div className="
              mt-6 md:mt-8 
              flex flex-wrap justify-center lg:justify-start 
              gap-4 md:gap-6
            ">
              {[
                { value: "15+", label: "Years Experience" },
                { value: "1000+", label: "Students Trained" },
                { value: "20+", label: "Courses Available" }
              ].map((item, i) => (
                <div key={i} className="text-center">
                  <div className="text-lg sm:text-xl md:text-2xl font-bold text-amber-500">
                    {item.value}
                  </div>
                  <div className="text-xs sm:text-sm text-gray-600">
                    {item.label}
                  </div>
                </div>
              ))}
            </div>

            {/* SINGLE CTA BUTTON */}
            <div className="mt-6 md:mt-10 flex justify-center lg:justify-start">
              <Link href="/contact">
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
                  Contact Us
                </Button>
              </Link>
            </div>

            <p className="
              mt-6 md:mt-8 
              text-xs sm:text-sm 
              text-gray-500
            ">
              Asola Fatehpur Beri, Delhi • Founded 2006 • Trusted Since 2009
            </p>
          </motion.div>

          {/* RIGHT VISUAL */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="relative flex justify-center items-center"
          >
            <div className="relative w-full max-w-[280px] sm:max-w-sm md:max-w-md aspect-square">
              <Image 
                src="/logo2.png" 
                alt="CITN Institute" 
                width={500} 
                height={500}
                className="w-full h-auto object-contain"
                priority
              />
            </div>
          </motion.div>

        </div>
      </div>
    </section>
  );
}
