"use client";

import { motion } from "framer-motion";
import { Quote, Star } from "lucide-react";
import SectionHeading from "@/components/SectionHeading";

export default function Testimonials() {
  const testimonials = [
    {
      name: "Aman Verma",
      role: "Web Developer",
      review:
        "CITN helped me gain real skills and confidence. Trainers are supportive, practical, and focused on what actually matters at work.",
    },
    {
      name: "Priya Sharma",
      role: "Graphic Designer",
      review:
        "The best institute near Chattarpur for computer courses. I completed my program and moved into design work with a proper portfolio.",
    },
    {
      name: "Rahul Mehta",
      role: "Digital Marketer",
      review:
        "Friendly classroom, practical training and honest career guidance. I would recommend CITN to anyone starting from scratch.",
    },
  ];

  return (
    <section className="section-pad bg-white">
      <div className="page-wrap">
        <SectionHeading
          eyebrow="Student stories"
          title="What our students"
          highlight="say"
          description="Hear from learners who built skills, confidence and a clearer career path at CITN."
        />

        <div className="mt-10 grid gap-6 md:grid-cols-3 lg:mt-14">
          {testimonials.map((t, i) => (
            <motion.article
              key={t.name}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              viewport={{ once: true }}
              className="surface-card relative p-7"
            >
              <Quote className="absolute right-6 top-6 h-8 w-8 text-amber-100" />
              <div className="mb-4 flex items-center gap-1">
                {Array.from({ length: 5 }).map((_, star) => (
                  <Star
                    key={star}
                    className="h-4 w-4 fill-amber-400 text-amber-400"
                  />
                ))}
              </div>
              <p className="text-sm leading-relaxed text-stone-600">“{t.review}”</p>
              <div className="mt-6 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700">
                  {t.name.charAt(0)}
                </div>
                <div>
                  <h4 className="font-bold text-ink">{t.name}</h4>
                  <p className="text-sm text-stone-500">{t.role}</p>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}
