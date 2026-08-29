"use client";

import ContactForm from "@/components/ContactForm";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import DynamicSectionsProvider from "@/components/sections/DynamicSectionsProvider";
import SectionSlot from "@/components/sections/SectionSlot";

export default function ContactPage() {
  return (
    <DynamicSectionsProvider page="contact">
    <main className="bg-[#fafafa]">
      <SectionSlot anchor="hero" placement="before" />
      <section className="mesh-grid">
        <div className="page-wrap pt-28 pb-12 md:pt-32">
          <Reveal clip>
            <p className="eyebrow">Contact</p>
            <h1 className="rule-title mt-4 display-title">Get in touch</h1>
            <p className="muted-copy mt-4 max-w-2xl">
              Questions about admissions, courses or counselling? Send a message or
              call us during office hours.
            </p>
          </Reveal>
        </div>
      </section>
      <SectionSlot anchor="hero" placement="after" />

      <SectionSlot anchor="contactForm" placement="before" />
      <section className="page-wrap pb-16">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <Stagger className="space-y-4">
            {[
              {
                icon: Phone,
                title: "Phone",
                value: "+91 99110 11767",
                href: "tel:+919911011767",
              },
              {
                icon: Mail,
                title: "Email",
                value: "info@citn.in",
                href: "mailto:info@citn.in",
              },
              {
                icon: MapPin,
                title: "Campus",
                value: "Asola Fatehpur Beri, Mehrauli, New Delhi 110074",
              },
              {
                icon: Clock,
                title: "Hours",
                value: "Mon–Sat, 9:00 AM – 7:00 PM",
              },
            ].map((item) => {
              const content = (
                <div className="surface-card flex items-start gap-4 p-5 transition hover:-translate-x-1 hover:-translate-y-1 hover:shadow-[6px_6px_0_0_#171717]">
                  <item.icon className="mt-0.5 h-4 w-4 text-orange-600" />
                  <div>
                    <p className="text-xs uppercase tracking-[0.16em] text-neutral-400">
                      {item.title}
                    </p>
                    <p className="mt-1 text-sm font-medium text-neutral-900">
                      {item.value}
                    </p>
                  </div>
                </div>
              );
              return item.href ? (
                <a key={item.title} href={item.href}>
                  {content}
                </a>
              ) : (
                <div key={item.title}>{content}</div>
              );
            })}
          </Stagger>

          <Reveal delay={0.08}>
            <div className="surface-card p-6 md:p-8">
              <h2 className="text-lg font-semibold text-neutral-950">Send a message</h2>
              <p className="mt-1 text-sm text-neutral-500">
                We’ll reply within one business day.
              </p>
              <div className="mt-6">
                <ContactForm purpose="general" />
              </div>
            </div>
          </Reveal>
        </div>
      </section>
      <SectionSlot anchor="contactForm" placement="after" />

      <SectionSlot anchor="map" placement="before" />
      <section className="page-wrap pb-20">
        <Reveal>
          <div className="overflow-hidden border border-neutral-200 bg-white">
            <div className="relative h-80">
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
          </div>
        </Reveal>
      </section>
      <SectionSlot anchor="map" placement="after" />

      <SectionSlot anchor="footer" placement="before" />
    </main>
    </DynamicSectionsProvider>
  );
}
