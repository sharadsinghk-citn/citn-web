"use client";

import { ShieldCheck, Award, Clock, Users } from "lucide-react";
import { motion } from "framer-motion";

export default function TrustBanner() {
  const items = [
    {
      icon: ShieldCheck,
      title: "Govt. recognized",
      desc: "Registered under NCT of Delhi",
    },
    {
      icon: Clock,
      title: "15+ years",
      desc: "Classroom teaching experience",
    },
    {
      icon: Users,
      title: "1000+ students",
      desc: "Trained from nearby South Delhi",
    },
    {
      icon: Award,
      title: "Quality focus",
      desc: "Practical, job-oriented training",
    },
  ];

  return (
    <section className="mt-10 border-y border-border bg-white md:mt-16">
      <div className="page-wrap py-7 md:py-8">
        <div className="grid grid-cols-2 gap-5 md:grid-cols-4 md:gap-8">
          {items.map((item, index) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: index * 0.08 }}
              viewport={{ once: true }}
              className="flex items-start gap-3"
            >
              <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                <item.icon className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-ink md:text-base">
                  {item.title}
                </h3>
                <p className="mt-0.5 text-xs text-stone-500 md:text-sm">
                  {item.desc}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
