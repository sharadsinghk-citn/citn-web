"use client";

import { motion } from "framer-motion";
import { CheckCircle, Award, Users, BookOpen, Shield, Laptop } from "lucide-react";
import SectionHeading from "@/components/SectionHeading";

export default function ValueProposition() {
  const values = [
    {
      title: "Industry-aligned courses",
      desc: "Curriculum shaped around current job-market skills, not just theory.",
      icon: BookOpen,
    },
    {
      title: "Expert trainers",
      desc: "Learn from mentors with classroom experience and industry exposure.",
      icon: Users,
    },
    {
      title: "Placement support",
      desc: "Career guidance, interview prep and counselling after the course.",
      icon: Award,
    },
    {
      title: "Practical learning",
      desc: "Hands-on assignments, labs and real-world classroom projects.",
      icon: CheckCircle,
    },
    {
      title: "Recognised certificates",
      desc: "Complete your program with a certificate you can actually use.",
      icon: Shield,
    },
    {
      title: "Flexible batches",
      desc: "Morning and evening slots so school and working students can join.",
      icon: Laptop,
    },
  ];

  return (
    <section className="section-pad bg-cream">
      <div className="page-wrap">
        <SectionHeading
          eyebrow="Why CITN"
          title="Built for students who want"
          highlight="results"
          description="A neighbourhood institute with structured teaching, personal attention and career-focused computer education."
        />

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:mt-14 lg:grid-cols-3 lg:gap-6">
          {values.map((item, index) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.06 }}
              viewport={{ once: true }}
              className="surface-card card-lift p-6"
            >
              <div className="mb-5 inline-flex rounded-xl bg-amber-50 p-3 text-amber-600">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-ink">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {item.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
