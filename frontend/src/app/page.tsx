import Image from "next/image";
import Link from "next/link";
import HomeBannerSlider from "@/components/HomeBannerSlider";
import ChristmasBannerCarousel from "@/components/christmas/ChristmasBannerCarousel";
import { isChristmasBannersActive } from "@/components/christmas/christmas-config";
import CourseShowcase from "@/components/CourseShowcase";
import DarkCTA from "@/components/DarkCTA";
import StatCounter from "@/components/StatCounter";
import PromoBanner from "@/components/PromoBanner";
import GalleryCollage from "@/components/GalleryCollage";
import SocialFeed from "@/components/SocialFeed";
import VideoFeed from "@/components/VideoFeed";
import Reveal from "@/components/motion/Reveal";
import Stagger from "@/components/motion/Stagger";
import BoxFrame from "@/components/motion/BoxFrame";
import { ClipboardList, MessagesSquare, FileCheck2, CalendarCheck } from "lucide-react";
import DynamicSectionsProvider from "@/components/sections/DynamicSectionsProvider";
import SectionSlot from "@/components/sections/SectionSlot";

const steps = [
  {
    icon: MessagesSquare,
    n: "01",
    title: "Inquiry",
    body: "Call, WhatsApp or visit the centre to see which course fits you.",
  },
  {
    icon: ClipboardList,
    n: "02",
    title: "Counselling",
    body: "Free guidance on duration, fees, batch timing and career path.",
  },
  {
    icon: FileCheck2,
    n: "03",
    title: "Registration",
    body: "Complete the form and submit the documents needed for admission.",
  },
  {
    icon: CalendarCheck,
    n: "04",
    title: "Batch allotment",
    body: "Get your class schedule and start learning in the next batch.",
  },
];

export default function Home() {
  return (
    <DynamicSectionsProvider page="home">
    <main className="bg-[#fafafa]">
      <section className="sr-only">
        <h1>
          CITN Institute – Centre For Information Technology And Network, Asola Fatehpur Beri, South Delhi
        </h1>
        <p>
          CITN Institute is a leading computer training center in Asola Fatehpur Beri,
          Mehrauli, South Delhi offering practical and job-oriented computer courses
          including Tally, Graphic Design, Web Development, DCA, ADCA and professional
          IT training since 2009.
        </p>
      </section>

      <SectionSlot anchor="hero" placement="before" />
      {isChristmasBannersActive() ? (
        <ChristmasBannerCarousel />
      ) : (
        <HomeBannerSlider />
      )}
      <SectionSlot anchor="hero" placement="after" />

      <SectionSlot anchor="intro" placement="before" />
      <section className="mesh-grid">
        <div className="page-wrap py-16 md:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <Reveal clip>
              <p className="eyebrow">Centre For Information Technology And Network</p>
              <h2 className="rule-title mt-4 font-display text-4xl font-semibold tracking-tight text-neutral-950 sm:text-5xl">
                Trusted & affordable classroom education
              </h2>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-neutral-500">
                CITN has been training students from Asola Fatehpur Beri, Chattarpur and
                Mehrauli since 2009 — computers, Tally, design and spoken English, with
                personal attention in every batch.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/courses" className="btn-primary">
                  Browse courses
                </Link>
                <Link href="/contact" className="btn-outline">
                  Talk to a counsellor
                </Link>
              </div>
            </Reveal>
            <Reveal delay={0.12}>
              <div className="flex justify-center">
                <BoxFrame className="w-full max-w-sm" pad="p-10">
                  <Image
                    src="/logo2.png"
                    alt="CITN Institute logo"
                    width={360}
                    height={360}
                    className="mx-auto h-auto w-full max-w-[240px] object-contain"
                    priority
                  />
                </BoxFrame>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
      <SectionSlot anchor="intro" placement="after" />

      <SectionSlot anchor="stats" placement="before" />
      <section className="page-wrap pb-6">
        <Stagger className="grid grid-cols-2 divide-x divide-y divide-neutral-200 border border-neutral-200 bg-white md:grid-cols-4 md:divide-y-0">
          <div className="px-6 py-10 md:px-8">
            <StatCounter value={15} suffix="+" label="Years teaching" />
          </div>
          <div className="px-6 py-10 md:px-8">
            <StatCounter value={1000} suffix="+" label="Students trained" />
          </div>
          <div className="px-6 py-10 md:px-8">
            <StatCounter value={20} suffix="+" label="Courses offered" />
          </div>
          <div className="px-6 py-10 md:px-8">
            <StatCounter value={98} suffix="%" label="Completion focus" />
          </div>
        </Stagger>
      </section>
      <SectionSlot anchor="stats" placement="after" />

      <SectionSlot anchor="promotions" placement="before" />
      <PromoBanner />
      <SectionSlot anchor="promotions" placement="after" />

      <SectionSlot anchor="courses" placement="before" />
      <CourseShowcase />
      <SectionSlot anchor="courses" placement="after" />

      <SectionSlot anchor="howItWorks" placement="before" />
      <section className="section-pad bg-[#fafafa]">
        <div className="page-wrap">
          <Reveal className="mx-auto mb-12 max-w-2xl text-center">
            <p className="eyebrow">Admissions</p>
            <h2 className="mt-3 display-title">How to join CITN</h2>
            <p className="muted-copy mt-3">
              A simple enrolment path — no confusion, no hidden steps.
            </p>
          </Reveal>
          <Stagger className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => (
              <div key={step.n} className="card-lift relative overflow-hidden border border-neutral-200 bg-white p-6">
                <span className="pointer-events-none absolute -right-1 -top-2 font-display text-6xl font-semibold text-neutral-100">
                  {step.n}
                </span>
                <div className="relative flex items-center justify-between">
                  <span className="citn-step-icon flex h-10 w-10 items-center justify-center border border-orange-200 bg-orange-50 text-orange-700">
                    <step.icon size={18} />
                  </span>
                  <span className="citn-step-num text-sm font-semibold text-orange-700">{step.n}</span>
                </div>
                <h3 className="relative mt-5 text-lg font-semibold text-neutral-950">{step.title}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-neutral-500">{step.body}</p>
              </div>
            ))}
          </Stagger>
        </div>
      </section>
      <SectionSlot anchor="howItWorks" placement="after" />

      <SectionSlot anchor="gallery" placement="before" />
      <GalleryCollage />
      <SectionSlot anchor="gallery" placement="after" />

      <SectionSlot anchor="youtube" placement="before" />
      <VideoFeed placement="homepage" title="From our YouTube channel" />
      <SectionSlot anchor="youtube" placement="after" />

      <SectionSlot anchor="instagram" placement="before" />
      <SocialFeed placement="homepage" title="From CITN" />
      <SectionSlot anchor="instagram" placement="after" />

      <SectionSlot anchor="cta" placement="before" />
      <div className="pt-12 md:pt-16">
        <DarkCTA />
      </div>
      <SectionSlot anchor="cta" placement="after" />

      <SectionSlot anchor="footer" placement="before" />
    </main>
    </DynamicSectionsProvider>
  );
}
