import { FileText, Sparkles, Layers, TrendingUp, MessageCircle, Target } from "lucide-react";
import { Reveal } from "@/lib/motion";

const POINTS = [
  { icon: FileText,      text: "Turn PDFs into organized, structured notes.",       color: "var(--a-cyan)" },
  { icon: Sparkles,      text: "Practice with quizzes generated from your syllabus.", color: "var(--a-coral)" },
  { icon: Layers,        text: "Revise smarter with spaced-repetition flashcards.",  color: "var(--a-lime)" },
  { icon: TrendingUp,    text: "Track progress chapter by chapter, honestly.",       color: "var(--a-yellow)" },
  { icon: MessageCircle, text: "Ask Raman whenever you're stuck — he remembers you.", color: "var(--a-indigo)" },
  { icon: Target,        text: "Prepare for exams from one unified workspace.",      color: "var(--a-orange)" },
];

export function WhyChooseAnusandhan() {
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <Reveal>
          <div className="max-w-3xl">
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-indigo)" }} />Why students choose Anusandhan</span>
            <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
              Everything you need to study — <span className="text-[color:var(--warm-ink)]/50">together.</span>
            </h2>
            <p className="mt-5 text-[color:var(--warm-ink)]/70 text-[17px] max-w-xl">
              Not one more AI chatbot. A calm, connected workspace designed around how students actually learn.
            </p>
          </div>
        </Reveal>

        <ul className="mt-14 grid gap-y-10 gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
          {POINTS.map((p, i) => (
            <Reveal key={p.text} delay={i * 60} as="li" className="flex items-start gap-4">
              <span
                className="shrink-0 size-11 rounded-2xl grid place-items-center"
                style={{ background: `color-mix(in oklab, ${p.color} 45%, white)` }}
                aria-hidden="true"
              >
                <p.icon className="size-5 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
              </span>
              <span className="font-heading text-[19px] sm:text-[21px] leading-snug font-semibold tracking-tight text-[color:var(--warm-ink)]">
                {p.text}
              </span>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
