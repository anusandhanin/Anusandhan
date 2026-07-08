import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter as Footer } from "@/components/site/footer";
import { ArrowRight, Sparkles } from "lucide-react";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing — Anusandhan" },
      { name: "description", content: "Simple pricing for ambitious students. Start free — upgrade to Premium for Raman Mentor and more." },
      { property: "og:title", content: "Pricing — Anusandhan" },
      { property: "og:description", content: "Start free. Upgrade when you're ready." },
    ],
  }),
  component: Pricing,
});

function Pricing() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <SiteHeader />
      <main className="max-w-4xl mx-auto px-6 lg:px-10 py-20 text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white border border-border px-3 py-1 text-xs font-semibold text-muted-foreground"><Sparkles className="size-3.5" /> Pricing</div>
        <h1 className="mt-4 font-heading text-5xl sm:text-6xl font-bold tracking-tight">Simple pricing.<br />Made for students.</h1>
        <p className="mt-5 text-lg text-muted-foreground">We're finalising our plans. Start free today — you'll be the first to hear when Premium opens.</p>
        <Link to="/auth" className="mt-8 inline-flex items-center gap-2 h-12 px-6 rounded-full bg-[oklch(0.48_0.20_268)] text-white text-sm font-semibold shadow-brand hover:brightness-110 transition">
          Start Learning Free <ArrowRight className="size-4" />
        </Link>
      </main>
      <Footer />
    </div>
  );
}
