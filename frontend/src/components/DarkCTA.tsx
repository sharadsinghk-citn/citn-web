"use client";

import Link from "next/link";
import Reveal from "@/components/motion/Reveal";
import Magnetic from "@/components/motion/Magnetic";

export default function DarkCTA({
  title = "Ready to Start?",
  description = "Don't let questions hold you back. Connect with our admissions team today to chart your path forward.",
  actionLabel = "Get Free Counselling",
  href = "/contact",
}: {
  title?: string;
  description?: string;
  actionLabel?: string;
  href?: string;
}) {
  return (
    <section className="page-wrap pb-20 md:pb-24">
      <Reveal clip>
        <div className="relative overflow-hidden bg-[#111827] px-6 py-14 text-center text-white md:px-16 md:py-16">
          <span className="citn-cta-topbar absolute inset-x-0 top-0 h-1 bg-orange-500" />
          <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 border border-white/10" />
          <span className="pointer-events-none absolute -bottom-8 -left-8 h-28 w-28 border border-white/10" />
          <p className="citn-cta-eyebrow text-[11px] font-semibold uppercase tracking-[0.24em] text-orange-300">
            Next step
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight md:text-4xl">
            {title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/65 md:text-base">
            {description}
          </p>
          <Magnetic className="mt-8 inline-flex">
            <Link href={href} className="btn-primary">
              {actionLabel}
            </Link>
          </Magnetic>
        </div>
      </Reveal>
    </section>
  );
}
