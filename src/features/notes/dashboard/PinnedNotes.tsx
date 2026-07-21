import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { Pin, ArrowRight, Bookmark } from "lucide-react";

import { readingMinutes, relativeTime, subjectAccent } from "./note-derivations";
import type { StudyNote } from "./types";

/**
 * Dedicated Pinned section. Shows up to four horizontal cards. Falls back
 * to the most recent notes as an "About to be pinned" preview so the
 * section is never dead space on a fresh account.
 */
export function PinnedNotes({ notes }: { notes: StudyNote[] }) {
  const reduce = useReducedMotion();
  const explicit = notes.filter(n => (n as { pinned?: boolean }).pinned).slice(0, 4);
  const usingFallback = explicit.length === 0;
  const items = usingFallback ? notes.slice(0, 4) : explicit;

  if (items.length === 0) return <PinnedEmpty />;

  return (
    <section aria-labelledby="notes-pinned" className="mt-10">
      <div className="mb-4 flex items-baseline justify-between">
        <div className="flex items-center gap-2">
          <Pin className="size-4 text-amber-600" aria-hidden />
          <h2 id="notes-pinned" className="font-heading text-xl font-semibold text-canvas-ink">
            Pinned
          </h2>
        </div>
        <span className="text-sm text-canvas-ink/55">
          {usingFallback ? "Recent picks — pin to keep them here" : `${items.length} pinned`}
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((n, i) => {
          const accent = subjectAccent(n.subject);
          return (
            <motion.div
              key={n.id}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.04, ease: [0.4, 0, 0.2, 1] }}
            >
              <Link
                to="/notes/workspace"
                search={{ id: n.id } as never}
                className="group relative flex flex-col h-full rounded-2xl bg-white border border-canvas-line/60 overflow-hidden hover:-translate-y-0.5 hover:shadow-[0_16px_36px_-18px_rgba(15,23,42,0.18)] hover:border-emerald-200/70 transition-all duration-200"
              >
                <div className={`h-14 bg-gradient-to-br ${accent.cover} border-b border-canvas-line/50 flex items-center justify-between px-4`}>
                  <span className={`inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase ${accent.ink}`}>
                    <span className={`size-1.5 rounded-full ${accent.dot}`} aria-hidden />
                    {n.subject || "General"}
                  </span>
                  <Bookmark className="size-4 text-canvas-ink/25 group-hover:text-amber-500 transition-colors" aria-hidden />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-medium text-canvas-ink line-clamp-2">{n.title}</h3>
                  <p className="mt-1 text-[13px] text-canvas-ink/55 line-clamp-2">
                    {(n.content || "").slice(0, 90) || "Empty note"}
                  </p>
                  <div className="mt-auto pt-3 flex items-center justify-between text-[12px] text-canvas-ink/50">
                    <span>{readingMinutes(n.content)} min</span>
                    <span className="group-hover:text-emerald-700 group-hover:translate-x-0.5 transition-all inline-flex items-center gap-1 font-medium">
                      Open <ArrowRight className="size-3" />
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-canvas-ink/40">
                    {relativeTime(n.last_opened_at || n.updated_at || n.created_at)}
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

function PinnedEmpty() {
  return (
    <section aria-labelledby="notes-pinned" className="mt-10">
      <div className="mb-4 flex items-baseline gap-2">
        <Pin className="size-4 text-amber-600" aria-hidden />
        <h2 id="notes-pinned" className="font-heading text-xl font-semibold text-canvas-ink">
          Pinned
        </h2>
      </div>
      <div className="rounded-2xl border border-dashed border-amber-200/60 bg-amber-50/30 p-8 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-white shadow-sm ring-1 ring-amber-100">
          <Pin className="size-5 text-amber-600" aria-hidden />
        </div>
        <h3 className="mt-3 font-heading text-lg font-semibold text-canvas-ink">
          Pin the notes you revisit most
        </h3>
        <p className="mt-1 text-sm text-canvas-ink/60">
          Pinned notes stay one tap away — perfect for formulas, timelines and quick references.
        </p>
      </div>
    </section>
  );
}
