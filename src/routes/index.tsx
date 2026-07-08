import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter as Footer } from "@/components/site/footer";
import { Hero } from "@/components/home/hero";
import { Band } from "@/components/home/band";
import { TrustedBy } from "@/components/home/trusted-by";
import { ClassroomPreview } from "@/components/home/classroom-preview";
import { ExamHubPreview } from "@/components/home/exam-hub-preview";
import { MeetRaman } from "@/components/home/meet-raman";
import { Testimonials } from "@/components/home/testimonials";
import { FinalCTA } from "@/components/home/final-cta";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Anusandhan — A Learning Operating System for Students" },
      { name: "description", content: "One calm workspace to read, understand, practice, master and revise every chapter — with Raman, your always-there study companion." },
      { property: "og:title", content: "Anusandhan — A Learning Operating System" },
      { property: "og:description", content: "The premium learning ecosystem for ambitious students." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:bg-[oklch(0.48_0.20_268)] focus:text-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        {/* Hero — dark aurora */}
        <Hero />

        {/* Trust strip — light */}
        <Band tone="light">
          <TrustedBy />
        </Band>

        {/* Classroom — soft blue tint */}
        <Band tone="tint">
          <ClassroomPreview />
        </Band>

        {/* Exam Hub — light with glass cards */}
        <Band tone="light">
          <ExamHubPreview />
        </Band>

        {/* Raman — soft blue tint (warm section) */}
        <Band tone="tint">
          <MeetRaman />
        </Band>

        {/* Testimonials — light */}
        <Band tone="light">
          <Testimonials />
        </Band>

        {/* Final CTA — dark with aurora */}
        <Band tone="dark-veil" aurora>
          <FinalCTA />
        </Band>
      </main>
      <Footer />
    </div>
  );
}
