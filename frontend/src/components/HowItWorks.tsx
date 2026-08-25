"use client";

import { motion } from "framer-motion";
import { BookOpen, Presentation, FolderKanban, BadgeCheck } from "lucide-react";
import SectionHeading from "@/components/SectionHeading";

export default function HowItWorks() {
  const steps = [
    {
      number: "01",
      title: "Enroll in a course",
      description: "Pick a certified program that matches your goal.",
      icon: BookOpen,
    },
    {
      number: "02",
      title: "Attend classes",
      description: "Join interactive offline sessions with personal attention.",
      icon: Presentation,
    },
    {
      number: "03",
      title: "Practice projects",
      description: "Apply every concept through assignments and lab work.",
      icon: FolderKanban,
    },
    {
      number: "04",
      title: "Get certified",
      description: "Finish with a certificate and career guidance.",
      icon: BadgeCheck,
    },
  ];

  return (
    <section className="section-pad bg-cream">
      <div className="page-wrap">
        <SectionHeading
          eyebrow="The process"
          title="Your learning"
          highlight="journey"
          description="A simple, structured path from enquiry to certification."
        />

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
              viewport={{ once: true }}
              className="relative surface-card p-6"
            >
              <div className="mb-6 flex items-center justify-between">
                <span className="rounded-xl bg-ink p-2.5 text-amber-400">
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="text-2xl font-extrabold text-amber-200">
                  {step.number}
                </span>
              </div>
              <h3 className="text-lg font-bold text-ink">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {step.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
