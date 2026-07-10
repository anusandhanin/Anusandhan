import { Quote } from "lucide-react";
import { Reveal } from "@/lib/motion";


const T = [
  {
    quote: "Anusandhan is the first study app that doesn't feel like homework. I actually WANT to open it.",
    name: "Ananya S.",
    role: "Class 11 · Delhi",
    color: "var(--a-lime)",
  },
  {
    quote: "Raman explained integrals better than my three coaching teachers combined. And it never got tired of my questions.",
    name: "Rohit K.",
    role: "JEE aspirant · Kota",
    color: "var(--a-cyan)",
  },
  {
    quote: "I went from panic-scrolling notes to actually revising with flashcards. Board result: 94%. I'll take it.",
    name: "Zara M.",
    role: "Class 12 · Mumbai",
    color: "var(--a-coral)",
  },
  {
    quote: "The mock tests feel like the real exam. Analytics told me exactly which chapters to fix.",
    name: "Vikram R.",
    role: "NEET aspirant",
    color: "var(--a-yellow)",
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
                <div>
                  <div className="font-semibold text-[color:var(--warm-ink)] text-sm">{t.name}</div>
                  <div className="text-[12px] text-[color:var(--warm-ink)]/60">{t.role}</div>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
