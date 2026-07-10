import { Link } from "@tanstack/react-router";
import { ArrowRight, PlayCircle } from "lucide-react";
import heroImg from "@/assets/hero-learner.png";
import { Reveal } from "@/lib/motion";

export function MarketingHero() {
  return (
    <section className="relative overflow-hidden" style={{ background: "var(--warm-bg)" }}>
      <div className="pointer-events-none absolute inset-0 -z-0">
        <Reveal delay={200} y={0}>
          <div className="absolute -top-24 -left-24 size-[420px] mk-blob opacity-70" style={{ background: "color-mix(in oklab, var(--a-lime) 55%, white)" }} />
        </Reveal>
        <Reveal delay={320} y={0}>
          <div className="absolute top-24 -right-32 size-[520px] mk-blob opacity-60" style={{ background: "color-mix(in oklab, var(--a-coral) 45%, white)" }} />
        </Reveal>
        <Reveal delay={440} y={0}>
          <div className="absolute bottom-0 left-1/3 size-[320px] mk-blob opacity-50" style={{ background: "color-mix(in oklab, var(--a-cyan) 55%, white)" }} />
        </Reveal>
        <div className="absolute inset-0 opacity-[0.05]" style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, black 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }} />
      </div>

      <div className="mk-container relative pt-16 sm:pt-24 pb-14 sm:pb-20">
        <div className="grid gap-14 lg:gap-10 lg:grid-cols-[1.05fr_0.95fr] items-center">
          <div className="max-w-[38rem]">
            <Reveal>
              <span className="mk-eyebrow">
                <span className="size-2 rounded-full" style={{ background: "var(--a-emerald)" }} />
                Now welcoming beta students
              </span>
            </Reveal>

            <Reveal delay={90}>
              <h1 className="mk-headline mt-6">
                Learn smarter.<br />
                <span className="relative inline-block">
                  Understand faster.
                  <svg className="absolute -bottom-2 left-0 w-full" height="14" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden>
                    <path d="M2 9 C 80 2, 160 14, 298 5" stroke="var(--a-coral)" strokeWidth="6" strokeLinecap="round" fill="none"
                      style={{ strokeDasharray: 320, strokeDashoffset: 320, animation: "mk-draw 1.6s cubic-bezier(0.16,1,0.3,1) 0.6s forwards" }} />
                  </svg>
                </span><br />
                Remember longer.
              </h1>
            </Reveal>

            <Reveal delay={200}>
              <p className="mt-7 text-[17px] sm:text-[19px] leading-relaxed text-[color:var(--warm-ink)]/70 max-w-[36rem]">
                Anusandhan turns every chapter, PDF and syllabus into notes, flashcards, quizzes and mock tests — with a patient tutor called Raman who explains it your way.
              </p>
            </Reveal>

            <Reveal delay={300}>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link to="/auth" className="mk-btn-primary mk-press">
                  Start learning free
                  <ArrowRight className="size-4" />
                </Link>
                <button className="mk-btn-ghost mk-press">
                  <PlayCircle className="size-5" />
                  Watch a 60s tour
                </button>
              </div>
            </Reveal>

            <Reveal delay={400}>
              <div className="mt-8 flex items-center gap-6 text-[13px] text-[color:var(--warm-ink)]/60">
                <div className="flex -space-x-2">
                  {["var(--a-coral)","var(--a-lime)","var(--a-cyan)","var(--a-yellow)"].map((c,i)=>(
                    <div key={i} className="size-8 rounded-full border-2 border-white" style={{ background: c }} />
                  ))}
                </div>
                <span>Loved by <b className="text-[color:var(--warm-ink)]">12,400+ students</b> across India</span>
              </div>
            </Reveal>
          </div>

          <Reveal delay={250} y={24}>
            <div className="relative mx-auto max-w-[560px] mk-tilt">
              <div className="absolute inset-6 mk-blob opacity-90" style={{ background: "color-mix(in oklab, var(--a-yellow) 40%, white)" }} />
              <img
                src={heroImg}
                alt="Curious student surrounded by notes, ideas and playful learning objects"
                width={1200}
                height={1200}
                className="relative w-full h-auto rounded-[36px]"
              />
              <div className="absolute -left-2 sm:-left-6 top-8 rotate-[-6deg] mk-float" style={{ ["--rot" as string]: "-6deg" }}>
                <StatChip color="var(--a-lime)" label="AI Notes" value="5 mins" />
              </div>
              <div className="absolute right-0 sm:-right-4 top-1/3 rotate-[7deg] mk-float" style={{ animationDelay: "1.4s", ["--rot" as string]: "7deg" } as React.CSSProperties}>
                <StatChip color="var(--a-coral)" label="Flashcards" value="+240 today" />
              </div>
              <div className="absolute left-1/4 -bottom-4 rotate-[-3deg] mk-float" style={{ animationDelay: "2.4s", ["--rot" as string]: "-3deg" } as React.CSSProperties}>
                <StatChip color="var(--a-cyan)" label="Streak" value="27 days 🔥" />
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function StatChip({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white border border-black/5 px-4 py-3 min-w-[150px]" style={{ boxShadow: "var(--mk-shadow-3)" }}>
      <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[color:var(--warm-ink)]/60">
        <span className="size-2 rounded-full" style={{ background: color }} />
        {label}
      </div>
      <div className="mt-1 font-heading text-lg font-extrabold text-[color:var(--warm-ink)]">{value}</div>
    </div>
  );
}
