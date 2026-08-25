"use client";

import Image from "next/image";
import Link from "next/link";
import DarkCTA from "@/components/DarkCTA";
import SocialFeed from "@/components/SocialFeed";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import BoxFrame from "@/components/motion/BoxFrame";

export default function AboutPage() {
  return (
    <main className="bg-[#fafafa]">
      <section id="about" className="mesh-grid scroll-mt-28">
        <div className="page-wrap pt-28 pb-16 md:pt-32">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <Reveal clip>
              <p className="eyebrow">About</p>
              <h1 className="rule-title mt-4 display-title">
                Empowering students since 2006
              </h1>
              <p className="muted-copy mt-5 max-w-xl">
                Centre For Information Technology And Network is a neighbourhood institute in Asola Fatehpur Beri focused on
                affordable, practical and job-oriented education in computers,
                academics and professional skills.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/courses" className="btn-primary">
                  Explore Courses
                </Link>
                <Link href="/contact" className="btn-outline">
                  Contact Us
                </Link>
              </div>
            </Reveal>
            <Reveal delay={0.1}>
              <div className="flex justify-center">
                <BoxFrame className="w-full max-w-sm" pad="p-10">
                  <Image
                    src="/logo2.png"
                    alt="CITN Institute logo"
                    width={320}
                    height={320}
                    className="mx-auto h-auto w-full max-w-[220px] object-contain"
                    priority
                  />
                </BoxFrame>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="page-wrap pb-16">
        <Stagger className="grid grid-cols-2 divide-x divide-y divide-neutral-200 border border-neutral-200 bg-white md:grid-cols-4 md:divide-y-0">
          {[
            ["18+", "Years experience"],
            ["1000+", "Students trained"],
            ["25+", "Courses offered"],
            ["98%", "Success focus"],
          ].map(([value, label]) => (
            <div key={label} className="px-6 py-8 md:px-8">
              <p className="font-display text-2xl font-semibold text-neutral-950">{value}</p>
              <p className="mt-1 text-sm text-neutral-500">{label}</p>
            </div>
          ))}
        </Stagger>
      </section>

      <section id="core-concepts" className="page-wrap scroll-mt-28 pb-16">
        <Reveal>
          <h2 className="display-title">Our core concepts</h2>
        </Reveal>
        <Stagger className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            ["Practical learning", "Hands-on training with real assignments."],
            ["Expert faculty", "Experienced teachers with industry exposure."],
            ["Career focus", "Programs designed for better job outcomes."],
            ["Trusted system", "Transparent teaching and proven results."],
          ].map(([title, body]) => (
            <div key={title} className="card-lift surface-card p-6">
              <span className="mb-4 block h-1 w-8 bg-orange-500" />
              <h3 className="font-semibold text-neutral-950">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-500">{body}</p>
            </div>
          ))}
        </Stagger>
      </section>

      <section id="mission-vision" className="page-wrap scroll-mt-28 pb-16">
        <Stagger className="grid gap-5 md:grid-cols-2">
          <div className="surface-card p-8">
            <p className="eyebrow">Vision</p>
            <h2 className="mt-3 text-2xl font-semibold text-neutral-950">Our vision</h2>
            <p className="mt-4 text-sm leading-relaxed text-neutral-500">
              To build a skilled and educated youth community through affordable,
              high-quality education in the digital era.
            </p>
          </div>
          <div className="surface-card p-8">
            <p className="eyebrow">Mission</p>
            <h2 className="mt-3 text-2xl font-semibold text-neutral-950">Our mission</h2>
            <p className="mt-4 text-sm leading-relaxed text-neutral-500">
              Provide practical education and technical skills through
              industry-relevant training, personal guidance and continuous support.
            </p>
          </div>
        </Stagger>
      </section>

      <section id="founders-message" className="page-wrap scroll-mt-28 pb-16">
        <Reveal clip>
          <div className="grid overflow-hidden border border-neutral-200 bg-white md:grid-cols-[1.2fr_0.8fr]">
            <div className="p-8 md:p-12">
              <p className="eyebrow">Center Head</p>
              <h2 className="mt-3 text-2xl font-semibold text-neutral-950 md:text-3xl">
                Words from our Center Head
              </h2>
              <blockquote className="mt-6 border-l-2 border-orange-500 pl-5 text-lg italic leading-relaxed text-neutral-700">
                “Education should create skills, confidence and a better future.
                Our focus is to empower every student with practical knowledge.”
              </blockquote>
              <p className="mt-6 font-semibold text-neutral-950">Mr. Sharad Kumar Singh</p>
              <p className="text-sm text-neutral-500">Center Head — 20+ years experience</p>
            </div>
            <div className="border-t border-neutral-200 bg-neutral-50 p-8 md:border-l md:border-t-0">
              <Image
                src="/center-head.png"
                alt="Center Head, CITN Institute"
                width={420}
                height={420}
                className="mx-auto h-auto w-full max-w-xs object-contain"
              />
            </div>
          </div>
        </Reveal>
      </section>

      <section id="faculty" className="page-wrap scroll-mt-28 pb-16">
        <Reveal>
          <h2 className="display-title">Our faculty</h2>
        </Reveal>
        <Stagger className="mt-8 grid gap-5 md:grid-cols-3">
          {[
            ["Expert trainers", "Industry professionals with years of classroom practice."],
            ["Certified mentors", "Instructors with recognised certifications."],
            ["Academic guides", "Mentors focused on each student’s progress."],
          ].map(([title, body]) => (
            <div key={title} className="card-lift surface-card p-6">
              <h3 className="font-semibold text-neutral-950">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-500">{body}</p>
            </div>
          ))}
        </Stagger>
      </section>

      <section id="achievements" className="page-wrap scroll-mt-28 pb-16">
        <Reveal>
          <h2 className="display-title">Achievements</h2>
        </Reveal>
        <Stagger className="mt-8 grid gap-3 md:grid-cols-2">
          {[
            "Thousands of successful students",
            "Recognised certifications",
            "Trusted institute in Asola Fatehpur Beri",
            "18+ years of classroom teaching",
            "Industry-relevant curriculum",
            "Personal attention in every batch",
          ].map((item) => (
            <div
              key={item}
              className="border border-neutral-200 bg-white px-5 py-4 text-sm text-neutral-700"
            >
              {item}
            </div>
          ))}
        </Stagger>
      </section>

      <SocialFeed placement="about" title="Campus on Instagram" />

      <section id="gallery" className="page-wrap scroll-mt-28 pb-8">
        <Reveal className="flex items-end justify-between gap-4">
          <h2 className="display-title">Campus gallery</h2>
          <Link href="/gallery" className="text-sm font-semibold text-orange-700">
            View gallery
          </Link>
        </Reveal>
        <Stagger className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ["/gallery/classroom1.jpg", "Classroom community"],
            ["/gallery/lab.jpg", "Computer lab"],
            ["/gallery/event.jpg", "Campus moment"],
          ].map(([src, alt]) => (
            <div key={src} className="overflow-hidden border border-neutral-200">
              <Image
                src={src}
                alt={alt}
                width={600}
                height={400}
                className="h-56 w-full object-cover"
              />
            </div>
          ))}
        </Stagger>
      </section>

      <DarkCTA />
    </main>
  );
}
