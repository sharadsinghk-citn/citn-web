"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ArrowRight, MapPin, ShieldCheck } from "lucide-react";

export default function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-cream">
      <div className="pointer-events-none absolute inset-0 grid-fade opacity-70" />
      <div className="page-wrap relative py-14 md:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-3 py-1.5 text-xs font-semibold text-amber-700 shadow-sm">
              <ShieldCheck size={14} />
              Trusted computer institute · South Delhi
            </div>

            <h1 className="text-3xl font-extrabold leading-[1.12] tracking-tight text-ink sm:text-4xl lg:text-5xl">
              Practical skills.
              <span className="block text-amber-500">Real careers.</span>
              Affordable education.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600 md:text-lg">
              <strong className="font-semibold text-ink">
                Centre For Information Technology And Network (CITN)
              </strong>{" "}
              has been training students in computers, English speaking and
              job-oriented programs since{" "}
              <strong className="text-ink">2009</strong> from Asola Fatehpur Beri.
            </p>

            <div className="mt-8 flex flex-wrap gap-8">
              {[
                { value: "15+", label: "Years of teaching" },
                { value: "1000+", label: "Students trained" },
                { value: "20+", label: "Career courses" },
              ].map((item) => (
                <div key={item.label}>
                  <div className="text-2xl font-extrabold text-ink md:text-3xl">
                    {item.value}
                  </div>
                  <div className="text-sm text-stone-500">{item.label}</div>
                </div>
              ))}
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/courses">
                <Button
                  size="lg"
                  className="h-12 rounded-full bg-amber-500 px-7 text-ink hover:bg-amber-400"
                >
                  Browse courses
                  <ArrowRight size={16} />
                </Button>
              </Link>
              <Link href="/contact">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-stone-300 bg-white px-7 text-ink hover:bg-stone-50"
                >
                  Talk to a counsellor
                </Button>
              </Link>
            </div>

            <p className="mt-6 flex items-center gap-2 text-sm text-stone-500">
              <MapPin size={14} className="text-amber-500" />
              Asola Fatehpur Beri, Delhi · Founded 2006 · Teaching since 2009
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="relative mx-auto w-full max-w-md"
          >
            <div className="absolute -inset-6 rounded-[2rem] bg-amber-200/40 blur-2xl" />
            <div className="relative overflow-hidden rounded-[2rem] border border-white bg-white p-8 shadow-[0_30px_80px_-40px_rgba(15,23,42,0.45)]">
              <Image
                src="/logo2.png"
                alt="CITN Institute"
                width={480}
                height={480}
                className="mx-auto h-auto w-full max-w-[280px] object-contain"
                priority
              />
              <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-cream p-4">
                  <p className="font-semibold text-ink">Offline classes</p>
                  <p className="mt-1 text-stone-500">Interactive classroom learning</p>
                </div>
                <div className="rounded-2xl bg-cream p-4">
                  <p className="font-semibold text-ink">Job-ready</p>
                  <p className="mt-1 text-stone-500">Projects, certificates & guidance</p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
