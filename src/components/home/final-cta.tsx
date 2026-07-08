import { Link } from "@tanstack/react-router";
import { ArrowRight, ShieldCheck, Sparkles, Timer } from "lucide-react";

export function FinalCTA() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-20 lg:py-28">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[oklch(0.55_0.19_240)] via-[oklch(0.48_0.20_268)] to-[oklch(0.55_0.22_300)] p-10 lg:p-16 text-center text-white shadow-brand">
        {/* Depth layers */}
        <div aria-hidden className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_20%_20%,white_0,transparent_35%),radial-gradient(circle_at_80%_80%,white_0,transparent_35%)]" />
        <div aria-hidden className="absolute -top-24 left-1/2 -translate-x-1/2 w-[70%] h-64 rounded-full bg-white/10 blur-3xl ambient-glow" />

        <div className="relative inline-flex items-center gap-2 rounded-full bg-white/15 backdrop-blur border border-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-white/90 mb-6">
          <Sparkles className="size-3.5" /> Free forever · No credit card
        </div>

        <h2 className="relative font-heading text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.05]">
          Your next chapter
          <br />
          starts tonight.
        </h2>
        <p className="relative mt-4 text-white/85 max-w-xl mx-auto text-lg">
          Join 42,000+ students who traded 5 open tabs for one calm workspace.
        </p>

        <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/auth"
            className="group inline-flex items-center gap-2 h-12 px-7 rounded-full bg-white text-[oklch(0.48_0.20_268)] font-bold shadow-lg hover:-translate-y-0.5 transition"
          >
            Start learning free
            <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/pricing"
            className="inline-flex items-center gap-2 h-12 px-5 rounded-full bg-white/10 backdrop-blur border border-white/20 text-sm font-semibold text-white hover:bg-white/20 transition"
          >
            See what's included
          </Link>
        </div>

        {/* Trust strip */}
        <div className="relative mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5"><Timer className="size-3.5" /> 30-second setup</span>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-3.5" /> Private by design</span>
          <span className="inline-flex items-center gap-1.5"><Sparkles className="size-3.5" /> Works with your syllabus</span>
        </div>
      </div>
    </section>
  );
}
