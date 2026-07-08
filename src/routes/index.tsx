import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter as Footer } from "@/components/site/footer";
import { Hero } from "@/components/home/hero";
import { ProductDemo } from "@/components/home/product-demo";
import { JourneyTimeline } from "@/components/home/journey-timeline";
import { StagesGroup } from "@/components/home/stages";
import { StatsStrip } from "@/components/home/stats-strip";
import { Testimonials } from "@/components/home/testimonials";
import { FinalCTA } from "@/components/home/final-cta";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Anusandhan — Learn Better. Score Higher." },
      { name: "description", content: "Everything you need to study — from understanding concepts to mastering exams — in one beautiful learning platform. Notes, mind maps, quizzes, mock tests, flashcards and Raman, your personal study companion." },
      { property: "og:title", content: "Anusandhan — Learn Better. Score Higher." },
      { property: "og:description", content: "A premium learning platform for ambitious students. Upload a chapter and see it become notes, mind maps, quizzes and mock tests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main>
        <Hero />
        <ProductDemo />
        <JourneyTimeline />
        <StagesGroup />
        <StatsStrip />
        <Testimonials />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
