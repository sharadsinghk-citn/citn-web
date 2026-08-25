"use client";

import { motion } from "framer-motion";
import { Video, FileText, Headphones, Award } from "lucide-react";

export default function StatsStrip() {
  const stats = [
    {
      icon: Video,
      title: "Daily offline",
      desc: "Interactive classroom sessions",
      value: "100%",
    },
    {
      icon: FileText,
      title: "Practice material",
      desc: "Notes, tests & sample papers",
      value: "1000+",
    },
    {
      icon: Headphones,
      title: "Doubt support",
      desc: "Personal doubt-solving help",
      value: "24/7",
    },
    {
      icon: Award,
      title: "Recognition",
      desc: "Awards & certified programs",
      value: "20+",
    },
  ];

  return (
    <section className="relative z-10 -mt-6 md:-mt-10">
      <div className="page-wrap">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          viewport={{ once: true }}
          className="surface-card grid grid-cols-2 gap-4 p-4 md:grid-cols-4 md:gap-0 md:p-2"
        >
          {stats.map((item, i) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              viewport={{ once: true }}
              className="flex items-center gap-3 rounded-xl p-3 md:border-r md:border-border md:last:border-r-0 md:p-5"
            >
              <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                <item.icon className="h-5 w-5 md:h-6 md:w-6" />
              </div>
              <div>
                <div className="text-lg font-extrabold text-ink md:text-xl">
                  {item.value}
                </div>
                <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
                <p className="hidden text-xs text-stone-500 md:block">{item.desc}</p>
              </div>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
