import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter as Footer } from "@/components/site/footer";
import { Crown, ArrowRight, Sparkles, CalendarRange, Target, BarChart3, TrendingUp, Compass, Heart, GraduationCap, Trophy } from "lucide-react";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/raman")({
  head: () => ({
    meta: [
      { title: "Raman Mentor — Your personal academic coach | Anusandhan" },
      { name: "description", content: "Raman is your personal academic coach. Personalized study plans, weekly reviews, exam strategy, progress tracking and motivation — all in one companion." },
      { property: "og:title", content: "Raman Mentor — Anusandhan" },
      { property: "og:description", content: "The AI mentor built to make you exam-ready." },
    ],
  }),
  component: RamanLanding,
});

const CAPABILITIES = [
  { icon: CalendarRange, label: "Personalised study plans" },
  { icon: Target, label: "Daily missions" },
  { icon: BarChart3, label: "Weekly reviews" },
  { icon: GraduationCap, label: "Exam strategy" },
  { icon: TrendingUp, label: "Progress tracking" },
  { icon: Sparkles, label: "Weak-topic analysis" },
  { icon: Heart, label: "Motivation when it's hard" },
  { icon: Trophy, label: "Performance coaching" },
  { icon: Compass, label: "\"What should I study next?\"" },
];

function RamanLanding() {
  const { user } = useAuth();
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_10%_10%,oklch(0.94_0.09_75/0.6),transparent_60%),radial-gradient(60%_60%_at_90%_10%,oklch(0.92_0.11_300/0.55),transparent_60%),radial-gradient(60%_60%_at_50%_100%,oklch(0.96_0.02_240/0.9),transparent_65%)]" />
          <div className="max-w-6xl mx-auto px-6 lg:px-10 pt-20 pb-14 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[oklch(0.75_0.16_75)] to-[oklch(0.68_0.20_45)] text-white px-3 py-1 text-xs font-bold uppercase tracking-wider shadow-brand">
              <Crown className="size-3.5" /> Premium
            </div>
            <h1 className="mt-5 font-heading text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.02]">
              Meet Raman.
              <br />
              <span className="bg-gradient-to-r from-[oklch(0.55_0.19_240)] to-[oklch(0.55_0.22_300)] bg-clip-text text-transparent">Your personal academic coach.</span>
            </h1>
            <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto">
              Not another chatbot. Raman remembers your goals, spots your weak topics, plans your week, and shows up every day so you don't have to figure it out alone.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to={user ? "/mentor" : "/auth"}
                className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition"
              >
                {user ? "Open Raman" : "Try Raman Free"} <ArrowRight className="size-4" />
              </Link>
              <Link to="/pricing" className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-white border border-border text-foreground text-sm font-semibold hover:bg-muted transition">
                See Premium plans
              </Link>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-6 lg:px-10 py-16">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {CAPABILITIES.map((c, i) => (
              <div key={c.label} className="rounded-3xl bg-white border border-border shadow-soft p-6 animate-fade-up" style={{ animationDelay: `${i * 50}ms` }}>
                <div className="size-10 rounded-2xl bg-[oklch(0.96_0.03_270)] grid place-items-center">
                  <c.icon className="size-5 text-[oklch(0.48_0.20_268)]" />
                </div>
                <div className="mt-4 font-semibold text-foreground">{c.label}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="max-w-4xl mx-auto px-6 lg:px-10 pb-24">
          <div className="rounded-[2rem] bg-white border border-border shadow-soft p-8 lg:p-12">
            <blockquote className="font-heading text-2xl sm:text-3xl leading-snug text-foreground">
              "For the first time, I know exactly what to study today — and why."
            </blockquote>
            <div className="mt-4 text-sm text-muted-foreground">— Meera K., NEET 2026 aspirant</div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
