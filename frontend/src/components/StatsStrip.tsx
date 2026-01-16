"use client";

import { motion } from "framer-motion";
import { Video, FileText, Headphones, Award } from "lucide-react";

export default function StatsStrip() {
  const stats = [
    {
      icon: Video,
      title: "Daily Offline",
      desc: "Interactive classes",
      value: "100%",
    },
    {
      icon: FileText,
      title: "Practice Material",
      desc: "Tests, sample papers & notes",
      value: "1000+",
    },
    {
      icon: Headphones,
      title: "Doubt Support",
      desc: "24×7 solving sessions",
      value: "24/7",
    },
    {
      icon: Award,
      title: "Awards & Recognition",
      desc: "Aggregated awards",
      value: "20+",
    },
  ];

  return (
    <section className="relative w-full -mt-4 md:-mt-8 z-10">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          viewport={{ once: true }}
          className="bg-white rounded-xl md:rounded-2xl shadow-md p-3 md:p-5 border border-gray-100"
        >
          {/* 2 COLS ON MOBILE, 4 ON DESKTOP */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
            {stats.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                viewport={{ once: true }}
                className="flex items-center gap-2 md:gap-4"
              >
                <div className="flex-shrink-0">
                  <div className="p-2 bg-amber-50 rounded-lg">
                    <item.icon className="h-5 w-5 md:h-7 md:w-7 text-amber-500" />
                  </div>
                </div>

                <div>
                  <div className="text-base md:text-xl font-bold text-gray-900">
                    {item.value}
                  </div>

                  <h3 className="text-xs md:text-base font-semibold text-gray-900">
                    {item.title}
                  </h3>

                  <p className="hidden md:block text-xs text-gray-600">
                    {item.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
