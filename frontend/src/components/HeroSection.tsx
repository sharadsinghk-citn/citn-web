"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ShieldCheck, Star } from "lucide-react";


export default function HeroSection() {
  return (
    <section className="relative w-full mt-10 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 lg:pt-20 pb-16 md:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* LEFT CONTENT */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
          >
         

            {/* Heading */}
            <h1 className="text-4xl md:text-5xl lg:text-[3.5rem] font-extrabold leading-tight tracking-tight text-gray-900">
              Trusted & <span className="text-amber-500">Affordable Education</span> Platform
            </h1>

            {/* Description */}
            <p className="mt-6 max-w-xl text-lg text-gray-600 leading-relaxed">
              <strong className="font-bold text-gray-900">Centre For Information Technology And Network (CITN)</strong>{" "}
              has been empowering learners since <strong className="font-bold text-gray-900">2009</strong> with
              computer education, English speaking, and globally recognised
              distance learning programs.
            </p>

            {/* Stats */}
            <div className="mt-8 flex flex-wrap gap-6">
              <div className="text-center">
                <div className="text-2xl font-bold text-amber-500">15+</div>
                <div className="text-sm text-gray-600">Years Experience</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-amber-500">1000+</div>
                <div className="text-sm text-gray-600">Students Trained</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-amber-500">20+</div>
                <div className="text-sm text-gray-600">Courses Available</div>
              </div>
            </div>

            {/* CTA */}
            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/courses">
                <Button
                  size="lg"
                  className="px-10 bg-amber-500 hover:bg-amber-600 text-white shadow-lg hover:shadow-xl transition-all"
                >
                  Get Started
                </Button>
              </Link>
              <Link href="/contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="px-10 border-amber-500 text-amber-600 hover:bg-amber-50 hover:border-amber-600"
                >
                  Free Counselling
                </Button>
              </Link>
            </div>

            <p className="mt-8 text-sm text-gray-500">
              Asola Fatehpur Beri, Delhi • Founded 2006 • Trusted Since 2009
            </p>
          </motion.div>

          {/* RIGHT VISUAL */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative flex justify-center items-center"
          >
            <div className="relative w-full max-w-md aspect-square rounded-2xl ">
              <Image 
                src="/logo2.png" 
                alt="CITN Institute" 
                width={500} 
                height={500}
                className="w-full h-auto object-contain"
              />
             
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}