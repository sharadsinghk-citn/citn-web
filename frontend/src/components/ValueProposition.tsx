"use client";

import { motion } from "framer-motion";
import { CheckCircle, Award, Users, BookOpen, Shield, Laptop } from "lucide-react";
import React from "react";

export default function ValueProposition() {
  const values = [
    {
      title: "Industry Aligned Courses",
      desc: "Curriculum designed as per current job market requirements.",
      icon: <BookOpen />,
    },
    {
      title: "Expert Trainers",
      desc: "Learn from professionals with real industry experience.",
      icon: <Users />,
    },
    {
      title: "Placement Support",
      desc: "Dedicated career guidance and interview preparation.",
      icon: <Award />,
    },
    {
      title: "Practical Learning",
      desc: "Hands-on projects and real-world assignments.",
      icon: <CheckCircle />,
    },
    {
      title: "Certified Courses",
      desc: "Globally recognized certifications after completion.",
      icon: <Shield />,
    },
    {
      title: "Flexible Timing",
      desc: "Morning & evening batches to suit your schedule.",
      icon: <Laptop />,
    },
  ];

  return (
    <section className="py-12 md:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* HEADER */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-8 md:mb-12"
        >
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 mb-3 md:mb-4">
            Why Choose <span className="text-amber-500">CITN</span>?
          </h2>

          <p className="text-base sm:text-lg text-gray-600 max-w-3xl mx-auto">
            We provide comprehensive learning solutions with a focus on practical skills and career growth.
          </p>
        </motion.div>

        {/* RESPONSIVE GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 lg:gap-8">
          {values.map((item, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
              viewport={{ once: true }}
              className="
                group bg-white 
                p-4 sm:p-5 md:p-6 lg:p-8 
                rounded-xl md:rounded-2xl 
                border border-gray-200 
                hover:border-amber-300 
                hover:shadow-lg 
                transition-all duration-300
              "
            >
              {/* ICON */}
              <div className="inline-flex p-2 md:p-3 bg-amber-50 rounded-lg md:rounded-xl mb-4 md:mb-6 group-hover:bg-amber-100 transition-colors">
                <div className="text-amber-500">
                  {React.cloneElement(item.icon, {
                    className: "w-5 h-5 md:w-6 md:h-6",
                  })}
                </div>
              </div>

              {/* CONTENT */}
              <h3 className="text-lg md:text-xl font-bold text-gray-900 mb-2 md:mb-3">
                {item.title}
              </h3>

              <p className="text-sm md:text-base text-gray-600">
                {item.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
