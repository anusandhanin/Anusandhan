import { BookOpen, Brain, Dumbbell, RefreshCw, Trophy } from "lucide-react";
import { Reveal } from "@/lib/motion";


const STAGES = [
  { label: "Learn",       Icon: BookOpen,  color: "var(--a-lime)",    copy: "Read notes tailored to your syllabus." },
  { label: "Understand",  Icon: Brain,     color: "var(--a-cyan)",    copy: "Ask Raman until every doubt is gone." },
  { label: "Practice",    Icon: Dumbbell,  color: "var(--a-orange)",  copy: "MCQs, short answers, applied problems." },
  { label: "Revise",      Icon: RefreshCw, color: "var(--a-coral)",   copy: "Flashcards resurface the tricky bits." },
  { label: "Master",      Icon: Trophy,    color: "var(--a-emerald)", copy: "Mock tests confirm you're exam-ready." },
];

export function StudyWorkflow() {
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <Reveal>
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
            <div className="max-w-2xl">
              <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-emerald)" }} />How students work</span>
              <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
                Five stages. <span className="text-[color:var(--warm-ink)]/50">Every chapter, the same rhythm.</span>
              </h2>
            </div>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-5 md:grid-cols-5">
          {STAGES.map((s, i) => (
            <Reveal
              key={s.label}
              delay={i * 80}
              className="relative rounded-[28px] p-6 flex flex-col justify-between min-h-[220px] overflow-hidden mk-lift"
              style={{ background: `color-mix(in oklab, ${s.color} 55%, white)`, boxShadow: "var(--mk-shadow-2)" }}
            >
              <div className="pointer-events-none absolute -bottom-10 -right-10 size-40 mk-blob opacity-60" style={{ background: `color-mix(in oklab, ${s.color} 75%, white)` }} />
              <div className="relative">
                <div className="text-[11px] font-bold uppercase tracking-widest text-[color:var(--warm-ink)]/60">Stage {i + 1}</div>
                <div className="mt-2 font-heading text-2xl font-extrabold tracking-tight text-[color:var(--warm-ink)]">{s.label}</div>
                <p className="mt-2 text-[14px] text-[color:var(--warm-ink)]/75">{s.copy}</p>
              </div>
              <div className="relative size-11 rounded-2xl bg-white grid place-items-center mt-4" style={{ boxShadow: "var(--mk-shadow-2)" }}>
                <s.Icon className="size-5 text-[color:var(--warm-ink)]" />
              </div>
            </Reveal>
          ))}
        </div>

      </div>
    </section>
  );
}
