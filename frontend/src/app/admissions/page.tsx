import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import DarkCTA from "@/components/DarkCTA";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import BoxFrame from "@/components/motion/BoxFrame";
import { ClipboardList, MessagesSquare, FileCheck2, CalendarCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Admissions",
  description:
    "Apply to CITN Institute — Centre For Information Technology And Network, Asola Fatehpur Beri. Inquiry, counselling, registration and batch allotment.",
  alternates: { canonical: "https://citn.in/admissions" },
};

const steps = [
  {
    icon: MessagesSquare,
    n: "01",
    title: "Inquiry",
    body: "Reach out online or visit our campus to explore available courses.",
  },
  {
    icon: ClipboardList,
    n: "02",
    title: "Counselling",
    body: "Get free, personalised guidance to choose the right path.",
  },
  {
    icon: FileCheck2,
    n: "03",
    title: "Registration",
    body: "Complete your application and submit the required documents.",
  },
  {
    icon: CalendarCheck,
    n: "04",
    title: "Batch allotment",
    body: "Receive your schedule and start classes in the next batch.",
  },
];

export default function AdmissionsPage() {
  return (
    <main className="bg-[#fafafa]">
      <section className="mesh-grid">
        <div className="page-wrap pt-28 pb-16 md:pt-32 md:pb-20">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <Reveal clip>
              <p className="eyebrow">Admissions</p>
              <h1 className="rule-title mt-4 font-display text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
                Begin your learning journey
              </h1>
              <p className="mt-5 max-w-lg text-base leading-relaxed text-neutral-500">
                Join Centre For Information Technology And Network. Our admissions
                team will help you pick a course, batch and fee plan that fits.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/contact" className="btn-primary">
                  Apply now
                </Link>
                <Link href="/courses" className="btn-outline">
                  See courses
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
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <h2 className="text-3xl font-semibold tracking-tight text-neutral-950">
            Admission process
          </h2>
          <p className="mt-3 text-sm text-neutral-500 md:text-base">
            Four clear steps from first inquiry to your first class.
          </p>
        </Reveal>
        <Stagger className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div key={step.n} className="card-lift relative overflow-hidden border border-neutral-200 bg-white p-6">
              <span className="pointer-events-none absolute -right-1 -top-2 font-display text-6xl font-semibold text-neutral-100">
                {step.n}
              </span>
              <div className="relative flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center border border-orange-200 bg-orange-50 text-orange-700">
                  <step.icon size={18} />
                </span>
                <span className="text-sm font-semibold text-orange-700">{step.n}</span>
              </div>
              <h3 className="relative mt-5 text-lg font-semibold text-neutral-950">{step.title}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-neutral-500">{step.body}</p>
            </div>
          ))}
        </Stagger>
      </section>

      <DarkCTA />
    </main>
  );
}
