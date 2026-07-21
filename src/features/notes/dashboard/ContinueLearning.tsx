import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { Clock, ArrowRight, CalendarClock, Sparkle, BookOpen } from "lucide-react";

import { ProgressRing } from "./ProgressRing";
import {
  masteryPercent, readingMinutes, readingProgress, relativeTime,
  revisionDueAt, revisionStage, subjectAccent,
} from "./note-derivations";
import type { StudyNote } from "./types";

/**
 * Continue Learning — three richly detailed cards showing subject cover,
 * reading progress ring, remaining time, last-opened, revision due,
 * and mastery. Falls back to a warm empty state on a fresh account.
 */
export function ContinueLearning({ notes }: { notes: StudyNote[] }) {
  const reduce = useReducedMotion();
  const items = notes.slice(0, 3);

  if (items.length === 0) return <ContinueEmpty />;

  return (
    <section aria-labelledby="notes-continue" className="mt-8">
      <div className="flex items-baseline justify-between mb-4">
        <h2 id="notes-continue" className="font-heading text-xl font-semibold text-canvas-ink">
          Continue Learning
        </h2>
        <Link
          to="/notes/workspace"
          className="text-sm font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
        >
          Open workspace <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((n, i) => {
          const pct = readingProgress(n);
          const totalMin = readingMinutes(n.content);
          const remainingMin = Math.max(1, Math.round(totalMin * (1 - pct / 100)));
          const mastery = masteryPercent(n);
          const stage = revisionStage(n);
          const due = revisionDueAt(n);
          const accent = subjectAccent(n.subject);
          const dueLabel =
            due.toDateString() === new Date().toDateString()
              ? "Due today"
              : `Due ${due.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;

          return (
            <motion.div
              key={n.id}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: i * 0.05, ease: [0.4, 0, 0.2, 1] }}
            >
              <Link
                to="/notes/workspace"
                search={{ id: n.id } as never}
                className="group flex flex-col h-full rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.03)] overflow-hidden hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-20px_rgba(15,23,42,0.22)] hover:border-emerald-200/70 transition-all duration-200"
              >
                {/* Cover illustration */}
                <div className={`relative h-24 bg-gradient-to-br ${accent.cover} border-b border-canvas-line/40 overflow-hidden`}>
                  <div className="absolute inset-0 opacity-40" aria-hidden>
                    <div className="absolute -bottom-6 -right-4 size-24 rounded-2xl rotate-6 bg-white/70 shadow-sm" />
                    <div className="absolute -bottom-2 right-10 size-20 rounded-2xl -rotate-6 bg-white/60 shadow-sm" />
                    <div className="absolute top-3 left-4 size-8 rounded-lg bg-white/70 shadow-sm rotate-3" />
                  </div>
                  <div className="relative flex items-center justify-between p-4">
                    <span className={`inline-flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur px-2.5 py-1 text-[11px] font-semibold ${accent.ink} ring-1 ring-white/60`}>
                      <span className={`size-1.5 rounded-full ${accent.dot}`} aria-hidden />
                      {n.subject || "General"}
                    </span>
                    <ProgressRing value={pct} size={40} stroke={4} />
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="font-heading text-lg font-semibold text-canvas-ink line-clamp-2">
                    {n.title}
                  </h3>
                  <p className="mt-1 text-sm text-canvas-ink/60 line-clamp-2">
                    {(n.content || "").slice(0, 140) || "Empty note — open to add your first idea."}
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-[12px] text-canvas-ink/60">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5 text-canvas-ink/45" aria-hidden />
                      {remainingMin} min left
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen className="size-3.5 text-canvas-ink/45" aria-hidden />
                      {relativeTime(n.last_opened_at || n.updated_at || n.created_at)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarClock className="size-3.5 text-canvas-ink/45" aria-hidden />
                      {dueLabel}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkle className="size-3.5 text-canvas-ink/45" aria-hidden />
                      {mastery}% · {stage}
                    </span>
                  </div>

                  <div className="mt-4 pt-4 border-t border-canvas-line/40 flex items-center justify-between">
                    <div className="text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/45">
                      Reading progress
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 px-3 py-1 text-xs font-semibold group-hover:bg-emerald-100 transition-colors">
                      Continue <ArrowRight className="size-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function ContinueEmpty() {
  return (
    <section className="mt-8">
      <div className="rounded-2xl border border-dashed border-emerald-200/60 bg-gradient-to-br from-emerald-50/40 via-white to-lime-50/30 p-8 sm:p-10 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-white ring-1 ring-emerald-100 shadow-[0_10px_24px_-14px_rgba(16,185,129,0.4)]">
          <BookOpen className="size-6 text-emerald-600" aria-hidden />
        </div>
        <h3 className="mt-4 font-heading text-lg font-semibold text-canvas-ink">
          Your reading list starts here
        </h3>
        <p className="mt-1 text-sm text-canvas-ink/60 max-w-md mx-auto">
          Generate your first note from a topic, PDF or YouTube lecture — Raman will keep track of your progress from then on.
        </p>
        <Link
          to="/notes/workspace"
          search={{ action: "topic" } as never}
          className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-canvas-ink text-white px-4 py-2 text-sm font-semibold hover:-translate-y-0.5 transition-transform shadow-[0_10px_20px_-12px_rgba(20,20,40,0.45)]"
        >
          Create your first note <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  );
}
