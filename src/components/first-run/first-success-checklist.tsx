/**
 * First-Run — First Success Checklist.
 *
 * Five paths to a first learning win. Each row links to the matching
 * workspace and reflects the student's own progress derived from
 * `useFirstRunState`. Uses only shared primitives; no bespoke UI.
 */

import { Link } from "@tanstack/react-router";
import { BookOpen, MessageSquare, FileUp, Layers, Target, CheckCircle2, ArrowRight } from "lucide-react";

import { Reveal } from "@/components/ui/reveal";
import type { FirstRunState, FirstSuccessKey } from "@/lib/first-run";

type Row = {
  key: FirstSuccessKey;
  title: string;
  description: string;
  ctaLabel: string;
  ctaTo: string;
  Icon: React.ComponentType<{ className?: string }>;
};

const ROWS: readonly Row[] = [
  { key: "generate_note",     title: "Generate your first Note",   description: "Turn any topic into a structured study note.",     ctaLabel: "Generate note",   ctaTo: "/notes",       Icon: BookOpen },
  { key: "ask_raman",         title: "Ask Raman a doubt",          description: "Your personal tutor, grounded in your syllabus.", ctaLabel: "Open Raman",      ctaTo: "/ask-raman",   Icon: MessageSquare },
  { key: "upload_pdf",        title: "Upload your first PDF",      description: "Chat with your book — highlights become notes.",   ctaLabel: "Upload PDF",      ctaTo: "/read",        Icon: FileUp },
  { key: "create_flashcards", title: "Create your first Flashcards", description: "Spaced recall that fits into 5 minutes a day.",   ctaLabel: "Create cards",    ctaTo: "/flashcards",  Icon: Layers },
  { key: "solve_quiz",        title: "Solve your first Quiz",      description: "A 5-question warm-up to see where you stand.",     ctaLabel: "Take quiz",       ctaTo: "/quiz",        Icon: Target },
] as const;

export function FirstSuccessChecklist({ state }: { state: FirstRunState }) {
  const doneCount = Object.values(state.successCompleted).filter(Boolean).length;
  return (
    <section aria-labelledby="first-success-title" className="rounded-2xl border border-border bg-card p-5">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="first-success-title" className="text-sm font-heading font-bold">
            Your first learning win
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Pick any one — takes under 10 minutes.
          </p>
        </div>
        <div className="text-[11px] font-semibold text-muted-foreground shrink-0" aria-live="polite">
          {doneCount} / {ROWS.length}
        </div>
      </header>

      <ol className="mt-4 space-y-2">
        {ROWS.map((row, i) => {
          const done = state.successCompleted[row.key];
          return (
            <Reveal key={row.key} delay={i * 40}>
              <li>
                <Link
                  to={row.ctaTo}
                  className={`group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 transition ${
                    done
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : "border-border hover:border-brand/40 hover:bg-brand/5"
                  } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
                  aria-label={`${row.title}${done ? " — completed" : ""}`}
                >
                  <span
                    aria-hidden
                    className={`size-9 rounded-xl grid place-items-center shrink-0 ${
                      done ? "bg-emerald-500/15 text-emerald-600" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {done ? <CheckCircle2 className="size-4" /> : <row.Icon className="size-4" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-heading font-semibold truncate">{row.title}</span>
                    <span className="block text-xs text-muted-foreground truncate">{row.description}</span>
                  </span>
                  <span className="text-xs font-semibold text-brand inline-flex items-center gap-1 shrink-0">
                    {done ? "Done" : row.ctaLabel}
                    {!done && <ArrowRight className="size-3.5 group-hover:translate-x-0.5 transition-transform motion-reduce:transform-none" aria-hidden />}
                  </span>
                </Link>
              </li>
            </Reveal>
          );
        })}
      </ol>
    </section>
  );
}
