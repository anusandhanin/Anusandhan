import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "About — Anusandhan" }, { name: "description", content: "Anusandhan is a modern AI-ready learning platform for students at every stage." }] }),
  component: () => (
    <div className="min-h-screen bg-surface">
      <SiteHeader />
      <main className="max-w-3xl mx-auto px-4 py-16">
        <h1 className="font-heading text-4xl font-bold mb-4">About Anusandhan</h1>
        <p className="text-muted-foreground text-lg leading-relaxed mb-4">
          Anusandhan is built for ambitious students who want to learn smarter, not just harder. We combine quizzes, flashcards, notes, and streaks into one beautiful platform — designed mobile-first so you can study anywhere.
        </p>
        <p className="text-muted-foreground leading-relaxed mb-4">
          From school to college to high-stakes competitive exams, our content is structured by category, subject and chapter so progress always feels clear and achievable.
        </p>
        <p className="text-muted-foreground leading-relaxed">
          We're just getting started. AI tutoring, video lessons, discussion forums, and a native mobile app are all on the roadmap.
        </p>
      </main>
      <SiteFooter />
    </div>
  ),
});
