import HomeBannerSlider from "@/components/HomeBannerSlider";
import HeroSection from "@/components/HeroSection";
import StatsStrip from "@/components/StatsStrip";
import TrustBanner from "@/components/TrustBanner";
import CourseShowcase from "@/components/CourseShowcase";

// NEW SECTIONS
import ValueProposition from "@/components/ValueProposition";
import WhyUsSection from "@/components/WhyUs";
import Testimonials from "@/components/Testimonials";
import HowItWorks from "@/components/HowItWorks";
import { CTASection } from "@/components/CTAsec";

export default function Home() {
  return (
    <main>

      {/* ===== SEO INTRO TEXT FOR GOOGLE ===== */}
      <section className="sr-only">
        <h1>
          CITN Institute – Best Computer Training Institute in Asola Fatehpur Beri, South Delhi
        </h1>

        <p>
          CITN Institute is a leading computer training center in Asola Fatehpur Beri, Mehrauli, South Delhi offering practical and job-oriented computer courses including Tally, Graphic Design, Web Development, DCA, ADCA and professional IT training since 2009.
        </p>

        <p>
          We provide affordable computer education with expert trainers, offline interactive classes and industry-recognized certifications for students from Asola, Fatehpur Beri, Chattarpur, Mehrauli and nearby South Delhi areas.
        </p>
      </section>
      {/* ===================================== */}

      <HomeBannerSlider />
      <HeroSection />
      <StatsStrip />
      <TrustBanner />
      <ValueProposition />
      <WhyUsSection />
      <CourseShowcase />
      <Testimonials />
      <HowItWorks />
      <CTASection />
    </main>
  );
}
