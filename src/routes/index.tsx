import { createFileRoute, Link } from "@tanstack/react-router";
import { Flame, Timer, Sparkles, Brain, Trophy, BookOpen, Target } from "lucide-react";
import heroImg from "@/assets/hero-student.jpg";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "EduVerse — Master any subject with AI-ready learning" },
      { name: "description", content: "Personalized learning paths for school, college, and competitive exams. Quizzes, flashcards, notes, daily challenges, streaks, and leaderboards." },
      { property: "og:title", content: "EduVerse — Master any subject" },
      { property: "og:description", content: "Quizzes, flashcards, notes, streaks and leaderboards for every learner." },
    ],
  }),
  component: LandingPage,
});

const categories = [
  { slug: "school", name: "School", icon: "🏫" },
  { slug: "college", name: "College", icon: "🏛️" },
  { slug: "government-exams", name: "Gov Exams", icon: "⚖️" },
  { slug: "engineering", name: "Engineering", icon: "⚙️" },
  { slug: "medical", name: "Medical", icon: "🩺" },
  { slug: "languages", name: "Languages", icon: "🌎" },
  { slug: "skills", name: "Skills", icon: "🎨" },
];

const features = [
  { icon: Sparkles, title: "AI Tutor", body: "Ask anything, get patient step-by-step explanations on demand." },
  { icon: Brain, title: "Smart Flashcards", body: "AI-tuned spaced repetition that learns how your memory works." },
  { icon: Target, title: "AI Study Planner", body: "Personalized daily plans that adapt to your pace and goals." },
  { icon: Timer, title: "Smart Quizzes", body: "Timed practice with explanations, marks, and negative marking." },
  { icon: BookOpen, title: "Study Notes", body: "Concise notes mapped to chapters across every subject." },
  { icon: Trophy, title: "XP, Badges & Certificates", body: "Earn rewards, climb leaderboards, prove what you've mastered." },
];

const testimonials = [
  { name: "Aanya S.", role: "NEET Aspirant", quote: "The streaks kept me consistent for months. My mocks jumped 40 marks." },
  { name: "Rohan M.", role: "JEE Candidate", quote: "Explanations after every quiz are the real game-changer." },
  { name: "Priya K.", role: "Class 12 Student", quote: "Clean, fast, and the flashcards make revision actually fun." },
];

function LandingPage() {
  return (
    <div className="min-h-screen bg-surface text-foreground">
      <SiteHeader />

      {/* Hero */}
      <header className="relative pt-12 md:pt-20 pb-20 px-4 overflow-hidden">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-brand-soft text-brand text-xs font-bold rounded-full mb-6 uppercase tracking-wider">
              <Sparkles className="size-3" /> New • AI Tutoring Live
            </div>
            <h1 className="font-heading text-5xl md:text-6xl font-bold leading-[1.05] mb-6">
              Master any subject with <span className="text-brand">EduVerse</span>
            </h1>
            <p className="text-lg text-muted-foreground mb-8 max-w-lg leading-relaxed">
              Personalized learning paths for school, college, and competitive exams. Powered by AI to help you learn 2x faster.
            </p>
            <div className="flex flex-wrap gap-3 mb-6">
              <Link to="/auth" className="px-6 py-3 bg-brand text-brand-foreground font-semibold rounded-full shadow-brand hover:scale-[1.02] transition">
                Start learning free
              </Link>
              <Link to="/categories" className="px-6 py-3 bg-card border border-border font-semibold rounded-full hover:bg-muted transition">
                Explore courses
              </Link>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex -space-x-3">
                {["JD", "AS", "ML"].map((i) => (
                  <div key={i} className="size-10 rounded-full bg-muted border-2 border-background grid place-items-center text-[10px] text-muted-foreground font-semibold">{i}</div>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">Joined by 50,000+ students this week</p>
            </div>
          </div>
          <div className="relative">
            <img
              src={heroImg}
              alt="Student learning with EduVerse"
              width={1280}
              height={1280}
              className="w-full aspect-square object-cover rounded-3xl border border-border shadow-soft"
            />
            <div className="absolute -bottom-6 -left-6 bg-card p-4 rounded-2xl shadow-soft border border-border flex items-center gap-3 animate-bounce-subtle">
              <div className="size-12 bg-warning/15 rounded-xl grid place-items-center"><Flame className="size-6 text-warning" /></div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Daily Streak</p>
                <p className="text-lg font-bold">12 Days</p>
              </div>
            </div>
            <div className="absolute -top-6 -right-6 bg-card p-4 rounded-2xl shadow-soft border border-border hidden md:flex items-center gap-3">
              <div className="size-12 bg-brand-soft rounded-xl grid place-items-center"><Trophy className="size-6 text-brand" /></div>
              <div>
                <p className="text-xs text-muted-foreground font-medium">Global Rank</p>
                <p className="text-lg font-bold">#412</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Categories */}
      <section className="py-20 bg-background border-y border-border">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-3">Explore Subjects</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">Curated content for every stage of your academic journey.</p>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4">
            {categories.map((c) => (
              <Link
                key={c.slug}
                to="/categories/$slug"
                params={{ slug: c.slug }}
                className="p-6 bg-card border border-border rounded-2xl flex flex-col items-center gap-3 hover:border-brand hover:shadow-soft transition"
              >
                <span className="text-3xl">{c.icon}</span>
                <span className="text-xs font-bold uppercase tracking-wide text-center">{c.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-24 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-3">Everything you need to learn</h2>
            <p className="text-muted-foreground">Tools designed around how memory actually works.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="p-6 bg-card border border-border rounded-2xl hover:border-brand transition">
                <div className="size-12 bg-brand-soft text-brand rounded-xl grid place-items-center mb-4">
                  <f.icon className="size-5" />
                </div>
                <h3 className="font-heading text-lg font-bold mb-1">{f.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="py-20 bg-background border-y border-border px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="font-heading text-3xl md:text-4xl font-bold mb-3">Loved by ambitious students</h2>
            <p className="text-muted-foreground">Real wins from the EduVerse community.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {testimonials.map((t) => (
              <div key={t.name} className="p-6 bg-card border border-border rounded-2xl">
                <p className="leading-relaxed mb-4">"{t.quote}"</p>
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-full bg-brand-soft text-brand grid place-items-center font-bold text-sm">{t.name[0]}</div>
                  <div>
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="max-w-4xl mx-auto bg-brand text-brand-foreground rounded-3xl p-12 text-center shadow-brand">
          <h2 className="font-heading text-3xl md:text-4xl font-bold mb-4">Ready to elevate your learning?</h2>
          <p className="opacity-80 mb-8 text-lg">Join thousands of students achieving their dreams with EduVerse.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link to="/auth" className="px-8 py-4 bg-background text-foreground font-bold rounded-2xl hover:scale-[1.02] transition">
              Start Learning Free
            </Link>
            <Link to="/categories" className="px-8 py-4 bg-brand-foreground/10 border border-brand-foreground/20 font-bold rounded-2xl hover:bg-brand-foreground/15 transition">
              Browse All Courses
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
