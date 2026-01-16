"use client";

import { motion } from "framer-motion";
import { Star } from "lucide-react";
// Enhanced Testimonials
export default function Testimonials() {
  const testimonials = [
    {
      name: "Aman Verma",
      role: "Web Developer",
      review: "CITN helped me gain real skills and confidence. Trainers are very supportive and practical.",
      rating: 5,
      avatar: "/avatar1.jpg"
    },
    {
      name: "Priya Sharma",
      role: "Graphic Designer",
      review: "The best institute in Chattarpur for computer courses. I got placed after completing my course.",
      rating: 5,
      avatar: "/avatar2.jpg"
    },
    {
      name: "Rahul Mehta",
      role: "Digital Marketer",
      review: "Friendly environment, practical training and great career guidance! Highly recommended.",
      rating: 5,
      avatar: "/avatar3.jpg"
    },
  ];

  return (
    <section className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">
            Student <span className="text-amber-500">Testimonials</span>
          </h2>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">
            Hear from our successful students who transformed their careers with CITN.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-8">
          {testimonials.map((t, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.2 }}
              viewport={{ once: true }}
              className="bg-white p-8 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-1 mb-4">
                {[...Array(t.rating)].map((_, i) => (
                  <Star key={i} className="h-4 w-4 text-amber-500 fill-current" />
                ))}
              </div>
              <p className="text-gray-700 mb-6 italic">"{t.review}"</p>
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-amber-100 rounded-full flex items-center justify-center">
                  <span className="font-bold text-amber-600">
                    {t.name.charAt(0)}
                  </span>
                </div>
                <div>
                  <h4 className="font-bold text-gray-900">{t.name}</h4>
                  <p className="text-sm text-gray-600">{t.role}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
