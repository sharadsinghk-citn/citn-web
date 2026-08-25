"use client";

import { motion } from "framer-motion";
import { GraduationCap, Monitor, Languages, ArrowRight } from "lucide-react";
import Link from "next/link";
import SectionHeading from "@/components/SectionHeading";

export default function FeaturesSection() {
  const tracks = [
    {
      title: "Computer courses",
      desc: "Tally, MS Office, DTP, graphic design, web development and diploma programs.",
      icon: Monitor,
      href: "/courses",
    },
    {
      title: "Language programs",
      desc: "Spoken English and communication training for school, college and working students.",
      icon: Languages,
      href: "/courses",
    },
    {
      title: "Academic tuition",
      desc: "Guided classroom support that builds concepts, confidence and exam readiness.",
      icon: GraduationCap,
      href: "/courses",
    },
  ];

  return (
    <section className="section-pad bg-white">
      <div className="page-wrap">
        <SectionHeading
          eyebrow="Learning tracks"
          title="Choose the path that"
          highlight="fits you"
          description="Three focused streams — so students can pick a course that matches their goal, not a one-size-fits-all catalog."
        />

        <div className="mt-10 grid gap-5 md:grid-cols-3 lg:mt-14">
          {tracks.map((track, i) => (
            <motion.div
              key={track.title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              viewport={{ once: true }}
            >
              <Link
                href={track.href}
                className="surface-card card-lift group flex h-full flex-col p-7"
              >
                <div className="mb-6 inline-flex rounded-2xl bg-ink p-3 text-amber-400">
                  <track.icon className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-ink">{track.title}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-stone-600">
                  {track.desc}
                </p>
                <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
                  Explore courses
                  <ArrowRight
                    size={15}
                    className="transition group-hover:translate-x-1"
                  />
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
