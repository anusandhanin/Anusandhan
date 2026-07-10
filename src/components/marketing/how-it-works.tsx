import { Compass, Upload, BookOpen, TrendingUp } from "lucide-react";
import { Reveal } from "@/lib/motion";

const STEPS = [
  { n: "01", icon: Compass,    title: "Choose your exam or subject", body: "Pick from JEE, NEET, UPSC, boards or any college subject.", color: "var(--a-cyan)" },
  { n: "02", icon: Upload,     title: "Upload PDFs or start from syllabus", body: "Bring your own notes, or let Anusandhan generate them from the syllabus.", color: "var(--a-coral)" },
  { n: "03", icon: BookOpen,   title: "Learn with notes, quizzes & Raman", body: "Read structured notes, practice quizzes, flip flashcards, ask your tutor.", color: "var(--a-lime)" },
  { n: "04", icon: TrendingUp, title: "Track progress, fix weak areas", body: "See mastery chapter by chapter and revise exactly what needs work.", color: "var(--a-indigo)" },
];

export function HowItWorks() {
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <Reveal>
          <div className="max-w-2xl">
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-lime)" }} />How it works</span>
            <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
              Four steps. <span className="text-[color:var(--warm-ink)]/50">Then you're studying.</span>
            </h2>
          </div>
        </Reveal>

        <ol className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal
              key={s.n}
              delay={i * 90}
              as="li"
              className="relative rounded-[28px] p-7 bg-white border border-black/5 mk-lift"
              style={{ boxShadow: "var(--mk-shadow-2)" }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="size-11 rounded-2xl grid place-items-center"
                  style={{ background: s.color }}
                  aria-hidden="true"
                >
                  <s.icon className="size-5 text-[color:var(--warm-ink)]" strokeWidth={2.2} />
                </span>
                <span className="font-heading text-[13px] font-bold tracking-widest text-[color:var(--warm-ink)]/40">
                  {s.n}
                </span>
              </div>
              <h3 className="mt-6 font-heading text-[19px] font-extrabold leading-snug text-[color:var(--warm-ink)]">
                {s.title}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[color:var(--warm-ink)]/70">
                {s.body}
              </p>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}
