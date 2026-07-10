import { Quote } from "lucide-react";
import { Reveal } from "@/lib/motion";


const T = [
  {
    quote: "I uploaded three semesters of PDFs and had structured notes and quizzes ready the same evening. Semester prep finally feels calm.",
    name: "Ananya S.",
    role: "Engineering · Semester prep",
    meta: "Notes + Quiz · 18-day streak",
    color: "var(--a-lime)",
  },
  {
    quote: "Flashcards + Raman is my daily UPSC revision loop. He remembers what I got wrong last week and re-asks it. That's the game.",
    name: "Rohit K.",
    role: "UPSC aspirant · Daily revision",
    meta: "Flashcards + Raman · 42-day streak",
    color: "var(--a-cyan)",
  },
  {
    quote: "Mock analytics showed my weakest chapter in Biology on day one. I fixed it. My next mock jumped 22 percentile.",
    name: "Vikram R.",
    role: "NEET student · Performance",
    meta: "Mock Analytics · +22 percentile",
    color: "var(--a-yellow)",
  },
  {
    quote: "Went from panic-scrolling NCERT the night before to actually revising with flashcards. Board result: 94%. I'll take it.",
    name: "Zara M.",
    role: "Class 12 · NCERT revision",
    meta: "Notes + Flashcards · Boards 94%",
    color: "var(--a-coral)",
  },
];

export function StudentStories() {
  return (
    <section className="mk-section" style={{ background: "color-mix(in oklab, var(--a-lavender) 15%, var(--warm-bg))" }}>
      <div className="mk-container">
        <Reveal>
          <div className="max-w-2xl">
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-indigo)" }} />Loved by learners</span>
            <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
              Why students keep coming back.
            </h2>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-6 sm:gap-7 md:grid-cols-2">
          {T.map((t, i) => (
            <Reveal
              key={i}
              delay={i * 90}
              as="figure"
              className="relative rounded-[32px] p-7 sm:p-9 bg-white border border-black/5 mk-lift"
              style={{ transform: `rotate(${i % 2 === 0 ? -0.4 : 0.5}deg)`, boxShadow: "var(--mk-shadow-2)" }}
            >
              <div className="absolute -top-4 -left-4 size-12 rounded-2xl grid place-items-center" style={{ background: t.color }}>
                <Quote className="size-5 text-[color:var(--warm-ink)]" />
              </div>

              <blockquote className="font-heading text-[color:var(--warm-ink)] text-[20px] sm:text-[22px] leading-snug font-semibold tracking-tight">
                "{t.quote}"
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <div className="size-10 rounded-full grid place-items-center text-[color:var(--warm-ink)] font-bold" style={{ background: `color-mix(in oklab, ${t.color} 55%, white)` }}>
                  {t.name[0]}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-[color:var(--warm-ink)] text-sm">{t.name}</div>
                  <div className="text-[12px] text-[color:var(--warm-ink)]/60">{t.role}</div>
                  <div className="mt-1 text-[11px] font-semibold uppercase tracking-widest text-[color:var(--warm-ink)]/50">{t.meta}</div>
                </div>
              </figcaption>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
