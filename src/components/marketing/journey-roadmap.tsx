import { FileUp, BookOpen, Layers, HelpCircle, RefreshCw, Timer, BarChart3, Trophy } from "lucide-react";
import { Reveal } from "@/lib/motion";


const STEPS = [
  { icon: FileUp,   label: "Upload PDF",         color: "var(--a-cyan)" },
  { icon: BookOpen, label: "AI reads it",         color: "var(--a-lime)" },
  { icon: BookOpen, label: "Creates Notes",       color: "var(--a-lime)" },
  { icon: Layers,   label: "Flashcards",          color: "var(--a-coral)" },
  { icon: HelpCircle, label: "Quiz",              color: "var(--a-orange)" },
  { icon: RefreshCw, label: "Revision",           color: "var(--a-yellow)" },
  { icon: Timer,    label: "Mock Test",           color: "var(--a-indigo)" },
  { icon: BarChart3, label: "Analytics",          color: "var(--a-blue)" },
  { icon: Trophy,   label: "Mastery",             color: "var(--a-emerald)" },
];

export function JourneyRoadmap() {
  return (
    <section className="mk-section relative overflow-hidden" style={{ background: "linear-gradient(180deg, var(--warm-bg), color-mix(in oklab, var(--a-cyan) 12%, var(--warm-bg)))" }}>
      <div className="mk-container relative">
        <Reveal>
          <div className="max-w-2xl">
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-blue)" }} />The learning journey</span>
            <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
              From messy PDF <span className="text-[color:var(--warm-ink)]/50">to</span> confident mastery.
            </h2>
            <p className="mt-4 text-[16px] text-[color:var(--warm-ink)]/70 max-w-[38rem]">
              Every chapter follows the same calm path. No apps to juggle, no context switching, no guilt.
            </p>
          </div>
        </Reveal>

        <ol className="mt-14 grid gap-4 sm:gap-5 grid-cols-2 md:grid-cols-3 lg:grid-cols-9">
          {STEPS.map((s, i) => (
            <Reveal key={s.label} as="li" delay={i * 60} className="relative">

              <div className="mk-card p-4 sm:p-5 h-full">
                <div className="flex items-center justify-between">
                  <div className="size-10 rounded-2xl grid place-items-center" style={{ background: `color-mix(in oklab, ${s.color} 55%, white)` }}>
                    <s.icon className="size-5 text-[color:var(--warm-ink)]" />
                  </div>
                  <span className="text-[11px] font-bold text-[color:var(--warm-ink)]/40">0{i + 1}</span>
                </div>
                <div className="mt-4 font-heading text-[15px] font-extrabold text-[color:var(--warm-ink)] leading-tight">
                  {s.label}
                </div>
              </div>
              {i < STEPS.length - 1 && (
                <svg className="hidden lg:block absolute top-1/2 -right-3 z-10 -translate-y-1/2" width="20" height="14" viewBox="0 0 20 14" aria-hidden>
                  <path d="M1 7 C 6 2, 12 12, 19 7" stroke="var(--warm-ink)" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 3" fill="none" />
                </svg>
              )}
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
