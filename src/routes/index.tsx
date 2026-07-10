import { createFileRoute } from "@tanstack/react-router";
import { FloatingNav } from "@/components/marketing/floating-nav";
import { MarketingFooter } from "@/components/marketing/site-footer";
import { MarketingHero } from "@/components/marketing/hero";
import { MarketingTrustedBy } from "@/components/marketing/trusted-by";
import { FeatureShowcase } from "@/components/marketing/feature-showcase";
import { JourneyRoadmap } from "@/components/marketing/journey-roadmap";
import { WhyChooseAnusandhan } from "@/components/marketing/why-choose";
import { MarketingComparison } from "@/components/marketing/comparison";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { StudentStories } from "@/components/marketing/student-stories";
import { MarketingPricing } from "@/components/marketing/pricing";
import { MarketingPrivacy } from "@/components/marketing/privacy";
import { MarketingFAQ } from "@/components/marketing/faq";
import { MarketingFinalCTA } from "@/components/marketing/final-cta";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Anusandhan — Learn Smarter. Understand Faster. Remember Longer." },
      { name: "description", content: "The calmest, most beautiful study workspace on the internet. AI notes, flashcards, quizzes, mind maps, mock tests and Raman — your patient AI tutor. Built for curious students." },
      { property: "og:title", content: "Anusandhan — A joyful place to actually learn" },
      { property: "og:description", content: "AI notes, flashcards, quizzes, mind maps and mock tests. Built for curious students, from board exams to JEE, NEET and UPSC." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-dvh" style={{ background: "var(--warm-bg)", color: "var(--warm-ink)" }}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-[color:var(--warm-ink)] focus:text-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>
      <FloatingNav />
      <main id="main">
        <MarketingHero />
        <MarketingTrustedBy />
        <JourneyRoadmap />
        <div id="features"><FeatureShowcase /></div>
        <WhyChooseAnusandhan />
        <MarketingComparison />
        <HowItWorks />
        <StudentStories />
        <MarketingPricing />
        <MarketingPrivacy />
        <MarketingFAQ />
        <MarketingFinalCTA />
      </main>
      <MarketingFooter />
    </div>
  );
}
