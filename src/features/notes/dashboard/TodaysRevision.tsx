import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { Clock, Sparkles, ArrowRight, Repeat2, Sunrise } from "lucide-react";

import { ProgressRing } from "./ProgressRing";
import {
  isDueToday, masteryPercent, readingMinutes, revisionStage,
  subjectAccent,
} from "./note-derivations";
import type { StudyNote } from "./types";

/**
 * Notes scheduled for revision today. Uses deterministic derivations from
 * the existing note payload — swap in real SM-2 data when the schema lands.
 */
export function TodaysRevision({ notes }: { notes: StudyNote[] }) {
  const reduce = useReducedMotion();
  const due = useMemo(() => notes.filter(isDueToday).slice(0, 4), [notes]);

  return (
    <section aria-labelledby="notes-todays-revision" className="mt-10">
      <div className="flex items-baseline justify-between mb-4">
        <div className="flex items-center gap-2">
          <Sunrise className="size-4 text-emerald-600" aria-hidden />
          <h2 id="notes-todays-revision" className="font-heading text-xl font-semibold text-canvas-ink">
            Today's Revision
          </h2>
        </div>
        <span className="text-sm text-canvas-ink/55">
          {due.length ? `${due.length} card${due.length === 1 ? "" : "s"} due` : "You're all caught up"}
        </span>
      </div>

      {due.length === 0 ? (
        <RevisionEmptyState notes={notes} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {due.map((n, i) => {
            const pct = masteryPercent(n);
            const stage = revisionStage(n);
            const mins = Math.max(3, Math.round(readingMinutes(n.content) / 2));
            const accent = subjectAccent(n.subject);
            return (
              <motion.div
                key={n.id}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, delay: i * 0.05, ease: [0.4, 0, 0.2, 1] }}
              >
                <Link
                  to="/notes/workspace"
                  search={{ id: n.id, mode: "revise" } as never}
                  className="group flex items-center gap-4 rounded-2xl bg-white border border-canvas-line/60 p-4 hover:shadow-[0_16px_36px_-18px_rgba(15,23,42,0.18)] hover:border-emerald-200/70 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <ProgressRing value={pct} size={52} stroke={5} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider uppercase">
                      <span className={`size-1.5 rounded-full ${accent.dot}`} aria-hidden />
                      <span className={accent.ink}>{n.subject || "General"}</span>
                      <span className="text-canvas-ink/30">·</span>
                      <span className="inline-flex items-center gap-1 text-canvas-ink/50">
                        <Repeat2 className="size-3" /> {stage}
                      </span>
                    </div>
                    <h3 className="mt-1 font-medium text-canvas-ink truncate">{n.title}</h3>
                    <div className="mt-1 flex items-center gap-3 text-[12px] text-canvas-ink/55">
                      <span className="inline-flex items-center gap-1"><Clock className="size-3" />{mins} min</span>
                      <span>{pct}% mastered</span>
                    </div>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 px-3 py-1.5 text-xs font-semibold group-hover:bg-emerald-100 transition-colors">
                    Review <ArrowRight className="size-3.5" />
                  </span>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function RevisionEmptyState({ notes }: { notes: StudyNote[] }) {
  const suggestion = notes[0];
  return (
    <div className="rounded-2xl border border-dashed border-emerald-200/70 bg-gradient-to-br from-emerald-50/50 via-white to-lime-50/40 p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
        <div className="grid size-14 place-items-center rounded-2xl bg-white shadow-[0_10px_24px_-14px_rgba(16,185,129,0.4)] ring-1 ring-emerald-100">
          <Sparkles className="size-6 text-emerald-600" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-heading text-lg font-semibold text-canvas-ink">
            No revisions scheduled today
          </h3>
          <p className="mt-1 text-sm text-canvas-ink/60">
            {suggestion
              ? <>Raman suggests reviewing <span className="font-medium text-emerald-700">{suggestion.title}</span> to keep it fresh.</>
              : "Generate a note and Raman will schedule your first revision."}
          </p>
        </div>
        <Link
          to="/notes/workspace"
          search={(suggestion ? { id: suggestion.id, mode: "revise" } : { action: "topic" }) as never}
          className="inline-flex items-center gap-1.5 rounded-full bg-canvas-ink text-white px-4 py-2 text-sm font-semibold hover:-translate-y-0.5 transition-transform shadow-[0_10px_20px_-12px_rgba(20,20,40,0.45)]"
        >
          {suggestion ? "Start review" : "Create your first note"}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}
