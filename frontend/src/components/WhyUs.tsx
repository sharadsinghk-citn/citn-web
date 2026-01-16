"use client";

import { motion } from "framer-motion";
import { Video, Users, Briefcase, Headphones, FileText, Laptop } from "lucide-react";
// Enhanced Features Section
export default function FeaturesSection() {
  const features = [
    { title: "Live Classes", icon: <Video className="w-6 h-6" />, desc: "Interactive offline sessions" },
    { title: "Recorded Lectures", icon: <Laptop className="w-6 h-6" />, desc: "Access anytime, anywhere" },
    { title: "Real Projects", icon: <FileText className="w-6 h-6" />, desc: "Hands-on practical experience" },
    { title: "Internship Support", icon: <Briefcase className="w-6 h-6" />, desc: "Industry exposure" },
    { title: "Career Guidance", icon: <Users className="w-6 h-6" />, desc: "Personalized career counseling" },
    { title: "Community Support", icon: <Headphones className="w-6 h-6" />, desc: "24/7 doubt solving" },
  ];

  return (
    <section className="py-20 bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center mb-12"
        >
          <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-4">
            What Makes Us <span className="text-amber-500">Special</span>
          </h2>
          <p className="text-lg text-gray-600 max-w-3xl mx-auto">
            Experience learning that goes beyond traditional classrooms.
          </p>
        </motion.div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              viewport={{ once: true }}
              className="bg-white p-6 rounded-xl border border-gray-200 hover:border-amber-300 hover:shadow-lg transition-all group"
            >
              <div className="flex items-start gap-4">
                <div className="p-3 bg-amber-50 rounded-lg group-hover:bg-amber-100 transition-colors">
                  <div className="text-amber-500">{f.icon}</div>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900 mb-2">{f.title}</h3>
                  <p className="text-gray-600">{f.desc}</p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}