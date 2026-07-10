import { useState } from "react";
import { Plus, Minus } from "lucide-react";

const QA = [
  { q: "Is Anusandhan actually free to try?", a: "Yes — the Curious plan is free forever with generous daily limits on notes, flashcards and quizzes. No card, no trial timer." },
  { q: "Which exams and boards do you cover?", a: "CBSE, ICSE and most state boards, plus JEE, NEET, UPSC foundation and college engineering. If your syllabus isn't listed, you can upload your PDF." },
  { q: "How is Raman different from ChatGPT?", a: "Raman is scoped to your syllabus, remembers your chapters, cites the source paragraph, and never confidently invents formulas. It's a tutor, not a chatbot." },
  { q: "Can I use it on mobile?", a: "Yes — Anusandhan is redesigned for mobile with a floating bottom nav, thumb-friendly touch targets, and offline reading for downloaded notes." },
  { q: "What happens to my uploaded PDFs?", a: "They're stored privately in your account, encrypted at rest, and never used to train models. You can delete anything at any time." },
];

export function MarketingFAQ() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-cyan)" }} />Questions, answered</span>
            <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
              Everything you might be wondering.
            </h2>
            <p className="mt-5 text-[color:var(--warm-ink)]/70 max-w-md">
              Still not sure? Message us at <a href="mailto:hi@anusandhan.app" className="underline decoration-[color:var(--a-coral)] underline-offset-4 decoration-2">hi@anusandhan.app</a> — a real human replies.
            </p>
          </div>
          <div className="space-y-3">
            {QA.map((item, i) => {
              const isOpen = open === i;
              return (
                <div key={item.q} className="rounded-3xl border border-black/5 bg-white overflow-hidden">
                  <button
                    onClick={() => setOpen(isOpen ? null : i)}
                    className="w-full flex items-center justify-between gap-6 p-5 sm:p-6 text-left"
                    aria-expanded={isOpen}
                  >
                    <span className="font-heading font-extrabold text-[color:var(--warm-ink)] text-[16px] sm:text-[18px]">{item.q}</span>
                    <span className="size-9 rounded-full grid place-items-center shrink-0" style={{ background: isOpen ? "var(--warm-ink)" : "var(--warm-bg-2)" }}>
                      {isOpen ? <Minus className="size-4 text-white" /> : <Plus className="size-4 text-[color:var(--warm-ink)]" />}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-5 sm:px-6 pb-6 text-[15px] leading-relaxed text-[color:var(--warm-ink)]/75 animate-fade-up">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
