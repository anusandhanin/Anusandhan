import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Reveal } from "@/lib/motion";

const QA = [
  { q: "Can I upload my own PDFs?", a: "Yes. Upload your textbook, class notes or a chapter PDF and Anusandhan turns it into structured notes, flashcards and quizzes automatically." },
  { q: "Does it support handwritten notes?", a: "Yes — snap a clear photo or scan your handwritten pages. Our OCR extracts the text so you can revise, quiz and search across them." },
  { q: "Which exams and boards are supported?", a: "CBSE, ICSE and most state boards, plus JEE, NEET, UPSC foundation and popular college subjects. If your syllabus isn't listed, upload the PDF and we'll work from that." },
  { q: "Can I study multiple subjects at once?", a: "Absolutely. Every subject gets its own workspace with notes, flashcards, quizzes, mock tests and a mastery view — all in one dashboard." },
  { q: "Does Raman remember previous chats?", a: "Yes. Raman remembers your subjects, weak topics and past questions so every conversation picks up where you left off. You can clear this memory anytime." },
  { q: "Can I export my notes?", a: "Yes — export any note or flashcard deck to PDF or Markdown, or print them straight from the browser. Your content is yours to take." },
  { q: "Can I use Anusandhan on mobile?", a: "Yes. It's designed mobile-first with a floating bottom nav, thumb-friendly touch targets and offline reading for downloaded notes." },
  { q: "Is there a free plan?", a: "Yes — the Curious plan is free forever with generous daily limits on notes, flashcards and quizzes. No card required, no trial timer." },
];

export function MarketingFAQ() {
  return (
    <section className="mk-section" style={{ background: "var(--warm-bg)" }}>
      <div className="mk-container">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <div>
              <span className="mk-eyebrow"><span className="size-2 rounded-full" style={{ background: "var(--a-cyan)" }} />Real student questions</span>
              <h2 className="mt-5 font-heading font-extrabold tracking-[-0.03em] text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.02] text-[color:var(--warm-ink)]">
                Everything you might be wondering.
              </h2>
              <p className="mt-5 text-[color:var(--warm-ink)]/70 max-w-md">
                Still not sure? Message us at <a href="mailto:hi@anusandhan.app" className="underline decoration-[color:var(--a-coral)] underline-offset-4 decoration-2">hi@anusandhan.app</a> — a real human replies.
              </p>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <Accordion type="single" collapsible defaultValue="q-0" className="space-y-3">
              {QA.map((item, i) => (
                <AccordionItem
                  key={item.q}
                  value={`q-${i}`}
                  className="rounded-3xl border border-black/5 bg-white overflow-hidden !border-b"
                  style={{ boxShadow: "var(--mk-shadow-2)" } as React.CSSProperties}
                >
                  <AccordionTrigger className="!py-5 !px-6 !text-[16px] sm:!text-[18px] font-heading font-extrabold text-[color:var(--warm-ink)] hover:no-underline">
                    {item.q}
                  </AccordionTrigger>
                  <AccordionContent className="px-6 pb-6 text-[15px] leading-relaxed text-[color:var(--warm-ink)]/75">
                    {item.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
