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
      {/* Top Visual Attraction */}
      <HomeBannerSlider />

      {/* Core Hero Message */}
      <HeroSection />

      {/* Social Proof Stats */}
      <StatsStrip />

      {/* Immediate Trust Signals */}
      <TrustBanner />

      {/* WHY CHOOSE CITN - Strong Value Proposition */}
      <ValueProposition />

      {/* What Makes Us Special */}
      <WhyUsSection />

      {/* Main Offer - Courses */}
      <CourseShowcase />

      {/* Student Success Proof */}
      <Testimonials />

      {/* Clear Learning Roadmap */}
      <HowItWorks />

      <CTASection></CTASection>
    </main>
  );
}
