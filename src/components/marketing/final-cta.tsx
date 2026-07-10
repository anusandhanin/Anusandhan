import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/lib/motion";


export function MarketingFinalCTA() {
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <div
          className="relative overflow-hidden rounded-[48px] px-6 sm:px-14 py-16 sm:py-24 text-center"
          style={{ background: "linear-gradient(135deg, var(--a-blue), var(--a-indigo))" }}
        >
          <div className="pointer-events-none absolute -top-24 -left-16 size-80 mk-blob opacity-40" style={{ background: "var(--a-lime)" }} />
          <div className="pointer-events-none absolute -bottom-24 right-0 size-96 mk-blob opacity-30" style={{ background: "var(--a-coral)" }} />
          <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[600px] mk-blob opacity-20" style={{ background: "var(--a-cyan)" }} />

          <div className="relative">
            <Reveal>
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur text-white/90 text-[11px] font-bold uppercase tracking-widest">
                <span className="size-2 rounded-full bg-white" />
                Beta open · limited seats
              </span>
            </Reveal>
            <Reveal delay={80}>
              <h2 className="mt-6 mx-auto max-w-4xl font-heading font-extrabold tracking-[-0.035em] leading-[0.98] text-white text-[clamp(2.4rem,7vw,5.2rem)]">
                Ready to learn <span className="italic text-[color:var(--a-yellow)]">smarter</span> every day?
              </h2>
            </Reveal>
            <Reveal delay={180}>
              <p className="mt-6 text-white/80 text-[17px] sm:text-[19px] max-w-2xl mx-auto leading-relaxed">
                Join thousands of students building better study habits with Anusandhan.
              </p>
            </Reveal>
            <Reveal delay={280}>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
                <Link to="/auth" className="mk-press inline-flex items-center gap-2 h-14 px-7 rounded-full bg-white text-[color:var(--warm-ink)] font-semibold text-[15px] shadow-[0_20px_40px_-20px_rgba(0,0,0,0.35)]">
                  Start Learning Free
                  <ArrowRight className="size-4" />
                </Link>
                <a href="#features" className="mk-press inline-flex items-center h-14 px-6 rounded-full text-white font-semibold text-[15px] hover:bg-white/10">
                  Explore features
                </a>
                <Link to="/pricing" className="mk-press inline-flex items-center h-14 px-6 rounded-full text-white font-semibold text-[15px] hover:bg-white/10">
                  View pricing
                </Link>
              </div>
            </Reveal>
          </div>

        </div>
      </div>
    </section>
  );
}
