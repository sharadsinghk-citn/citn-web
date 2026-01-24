"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import ContactForm from "@/components/ContactForm";
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Users,
  Award,
  Globe,
} from "lucide-react";
import React from "react";

export default function ContactPage() {
  const contactInfo = [
    {
      icon: <Phone className="w-5 h-" />,
      title: "Phone",
      details: "+91 9911011767",
      subtitle: "9 AM to 7 PM",
      accent: "from-amber-400 to-amber-500",
      bg: "bg-amber-50",
    },
    {
      icon: <Mail className="w-5 h-5" />,
      title: "Email",
      details: "info@citn.in",
      subtitle: "admissions@citn.in",
      accent: "from-amber-400 to-amber-500",
      bg: "bg-amber-50",
    },

  ];

  return (
    <main className="min-h-screen mt-10 bg-gradient-to-b from-white via-amber-50/40 to-white">
      {/* HERO + TRUST */}
      <section className="relative overflow-hidden pt-20 pb-12">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-2"
            >
              <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 leading-tight">
                Get in <span className="text-amber-500">Touch</span> — We’re here
                to guide your next step
              </h1>
              <p className="mt-4 text-lg text-gray-700 max-w-2xl">
                Questions about admissions, courses or career counselling? Fill
                the form or use the quick contact options — our admissions team
                responds quickly during office hours.
              </p>

         

              <div className="mt-8 flex gap-4 items-center">
                <div className="inline-flex items-center gap-3 bg-white/80 backdrop-blur-sm rounded-full px-4 py-2 shadow">
                  <Users className="w-5 h-5 text-amber-500" />
                  <div>
                    <div className="text-sm font-semibold text-gray-900">2000+</div>
                    <div className="text-xs text-gray-600">Students taught</div>
                  </div>
                </div>

                <div className="inline-flex items-center gap-3 bg-white/80 backdrop-blur-sm rounded-full px-4 py-2 shadow">
                  <Award className="w-5 h-5 text-amber-500" />
                  <div>
                    <div className="text-sm font-semibold text-gray-900">Trusted since 2009</div>
                    <div className="text-xs text-gray-600">Local Offline Programs</div>
                  </div>
                </div>
              </div>
            </motion.div>
<div className="grid grid-cols-1 sm:grid-cols-1 gap-6">
                {contactInfo.map((item, i) => (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: i * 0.06 }}
                    viewport={{ once: true }}
                    className={`p-5 rounded-xl ${item.bg} border border-amber-100 shadow-sm hover:shadow-lg transition-transform transform hover:-translate-y-1`}
                    role="article"
                    aria-label={item.title}
                  >
                    <div className="flex items-start gap-4">
                      <div className={`inline-flex items-center justify-center w-12 h-12 rounded-lg bg-gradient-to-br ${item.accent} text-white`}>{item.icon}</div>
                      <div>
                        <div className="text-sm text-gray-600">{item.title}</div>
                        <div className="text-lg font-semibold text-gray-900">{item.details}</div>
                        <div className="text-sm text-gray-500 mt-1">{item.subtitle}</div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
        
          </div>
        </div>
      </section>

      {/* MAIN GRID */}
      <section className="pb-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* CONTACT CARDS + MAP + FAQ */}
            <div className="lg:col-span-2">
              

              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                viewport={{ once: true }}
                className="mt-6 rounded-2xl overflow-hidden border border-gray-200 shadow-lg"
              >
                <div className="relative h-96">
                  <iframe
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3343.37231155569!2d77.18144547549431!3d28.455430975761974!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x390d1fe63cddb167%3A0x3b45b63f47c14bc3!2sCITN%20COMPUTER%20CENTRE!5e1!3m2!1sen!2sin!4v1768566337266!5m2!1sen!2sin"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    allowFullScreen
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="absolute inset-0"
                    title="CITN location map"
                  />
                </div>

                <div className="p-4 bg-white">
                  <h3 className="font-semibold text-gray-900">Plan your visit</h3>
                  <p className="text-sm text-gray-600 mt-1">We recommend booking an appointment before visiting to ensure staff availability.</p>
                </div>
              </motion.div>

              {/* FAQ */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                viewport={{ once: true }}
                className="mt-8"
              >
                <h2 className="text-2xl font-bold text-gray-900 mb-4">Frequently Asked Questions</h2>
                <div className="grid grid-cols-1 md:grid-cols-1 gap-8">
                  {[
                    {
                      q: "What are your office hours?",
                      a: "Mon-Sat: 9 AM - 7 PM. Sunday: 10 AM - 2 PM.",
                    },
                    {
                      q: "Do you provide free counselling sessions?",
                      a: "Yes — book via the form or call us to schedule a free session.",
                    },
                    {
                      q: "What courses do you offer?",
                      a: "Computer Education, English Speaking, Tally, DTP, Web Development, and diploma programs.",
                    },
                    {
                      q: "How can I visit your center?",
                      a: "Our center is in Chattarpur near the metro station. Please book before coming.",
                    },
                  ].map((faq, idx) => (
                    <details key={idx} className="bg-white border border-gray-200 rounded-xl p-4">
                      <summary className="font-medium text-gray-900 cursor-pointer">{faq.q}</summary>
                      <p className="mt-2 text-gray-600">{faq.a}</p>
                    </details>
                  ))}
                </div>
              </motion.div>
            </div>

            {/* RIGHT - FORM & QUICK CONTACT */}
            <aside className="sticky top-24">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                viewport={{ once: true }}
                className="bg-white border border-gray-100 rounded-2xl p-6 shadow-xl"
              >
                <h3 className="text-lg font-semibold text-gray-900">Send us a message</h3>
                <p className="text-sm text-gray-500 mt-1">We’ll reply within one business day.</p>

                <div className="mt-4">
                  <ContactForm purpose={"general"} />
                </div>

              </motion.div>

             
            </aside> 
          </div>
        </div>
      </section>
    </main>
  );
}
