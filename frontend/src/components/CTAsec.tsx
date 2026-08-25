"use client";

import { motion } from "framer-motion";
import { Button } from "./ui/button";
import Link from "next/link";

export function CTASection() {
  return (
    <section className="bg-cream pb-16 md:pb-24">
      <div className="page-wrap">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink px-6 py-14 text-center text-white md:px-12 md:py-16">
          <div className="pointer-events-none absolute inset-0 opacity-30 grid-fade" />
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-amber-400/20 blur-3xl" />
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="relative"
          >
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-amber-300">
              Admissions open
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">
              Start your learning journey today
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-base text-white/70 md:text-lg">
              Join students from Asola, Fatehpur Beri, Chattarpur and Mehrauli
              who chose practical classroom training at CITN.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/courses">
                <Button
                  size="lg"
                  className="h-12 rounded-full bg-amber-500 px-8 font-bold text-ink hover:bg-amber-400"
                >
                  Browse courses
                </Button>
              </Link>
              <Link href="/contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-white/20 bg-transparent px-8 font-bold text-white hover:bg-white/10"
                >
                  Contact admissions
                </Button>
              </Link>
            </div>
            <p className="mt-6 text-sm text-white/50">
              Limited seats · Next batch starting soon · Free counselling
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
