"use client";

import { ShieldCheck, Award, Clock, Users } from "lucide-react";
import { motion } from "framer-motion";

export default function TrustBanner() {
  const items = [
    {
      icon: ShieldCheck,
      title: "Govt. Recognized",
      desc: "Registered under NCT of Delhi",
      highlight: true,
    },
    {
      icon: Clock,
      title: "15+ Years",
      desc: "Industry Experience",
    },
    {
      icon: Users,
      title: "1000+ Students",
      desc: "Successfully Trained",
    },
    {
      icon: Award,
      title: "ISO Certified",
      desc: "Quality Education",
    },
  ];

  return (
    <section className="w-full mt-10 md:mt-16 mb-6 bg-white border-y border-gray-100">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 md:py-8">

        {/* DESKTOP: All in one line */}
        <div className="hidden md:flex justify-center items-center gap-8">
          {items.map((item, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: index * 0.1 }}
              viewport={{ once: true }}
              className="flex items-center gap-4"
            >
              <div className="flex-shrink-0">
                <div
                  className={`p-2 rounded-lg ${
                    item.highlight
                      ? "bg-gradient-to-br from-amber-500 to-amber-600"
                      : "bg-amber-50"
                  }`}
                >
                  <item.icon
                    className={`h-6 w-6 ${
                      item.highlight ? "text-white" : "text-amber-500"
                    }`}
                  />
                </div>
              </div>

              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {item.title}
                </h3>

                <p className="text-xs text-gray-600">
                  {item.desc}
                </p>
              </div>

              {index !== items.length - 1 && (
                <div className="h-8 w-px bg-gray-200 ml-4"></div>
              )}
            </motion.div>
          ))}
        </div>

        {/* MOBILE LAYOUT */}
        <div className="md:hidden">
          {/* Govt Recognized Centered */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            viewport={{ once: true }}
            className="flex justify-center mb-6"
          >
            <div className="flex items-center gap-3 bg-amber-50 px-4 py-3 rounded-xl border border-amber-100">
              <div className="p-2 bg-gradient-to-br from-amber-500 to-amber-600 rounded-lg">
                <ShieldCheck className="h-6 w-6 text-white" />
              </div>

              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Govt. Recognized Institute
                </h3>
                <p className="text-xs text-gray-600">
                  Registered under NCT of Delhi
                </p>
              </div>
            </div>
          </motion.div>

          {/* Bottom 3 in one row */}
          <div className="grid grid-cols-3 gap-2">
            {items.slice(1).map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
                viewport={{ once: true }}
                className="flex flex-col items-center text-center gap-2"
              >
                <div className="p-2 bg-amber-50 rounded-lg">
                  <item.icon className="h-5 w-5 text-amber-500" />
                </div>

                <h3 className="text-sm font-bold text-gray-900">
                  {item.title}
                </h3>
              </motion.div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}
