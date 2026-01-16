"use client";

import { motion } from "framer-motion";
import { Button } from "./ui/button";
import Link from "next/link";

export function CTASection() {
  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 rounded-3xl p-12 text-center text-white">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            <h2 className="text-3xl md:text-4xl font-extrabold mb-6">
              Start Your Learning Journey Today
            </h2>
            <p className="text-lg mb-8 max-w-2xl mx-auto">
              Join thousands of successful students who transformed their careers with CITN.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/courses">
                <Button
                  size="lg"
                  className="px-10 bg-white text-amber-600 hover:bg-gray-100 font-bold"
                >
                  Browse Courses
                </Button>
              </Link>
              <Link href="/contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="px-10 bg-white text-amber-600 hover:bg-gray-100 font-bold"
                >
                  Contact Us
                </Button>
              </Link>
            </div>
            <p className="mt-8 text-sm opacity-90">
              Limited seats available • Next batch starting soon
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}