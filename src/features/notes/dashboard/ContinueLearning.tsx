import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Clock, ArrowRight } from "lucide-react";
import type { StudyNote } from "./types";

function relative(iso?: string | null): string {
  if (!iso) return "—";
  const t = new Date(iso).getTime();
  const diff = Date.now() - t;
  const m = 60_000, h = 3_600_000, d = 86_400_000;
  if (diff < h) return `${Math.max(1, Math.round(diff / m))}m ago`;
  if (diff < d) return `${Math.round(diff / h)}h ago`;
  if (diff < 7 * d) return `${Math.round(diff / d)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function readingTime(text: string): number {
  const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

function progress(note: StudyNote): number {
  const p = (note as { reading_progress?: number }).reading_progress;
  if (typeof p === "number") return Math.max(0, Math.min(100, p));
  // Fallback heuristic: if opened, show 20%; else 0.
  return note.last_opened_at ? 20 : 0;
}

export function ContinueLearning({ notes }: { notes: StudyNote[] }) {
  const reduce = useReducedMotion();
  const items = notes.slice(0, 3);
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="notes-continue" className="mt-8">
      <div className="flex items-baseline justify-between mb-4">
        <h2 id="notes-continue" className="font-heading text-xl font-semibold text-canvas-ink">Continue Learning</h2>
        <Link to="/notes/workspace" className="text-sm font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1">
          Open workspace <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((n, i) => {
          const pct = progress(n);
          const mins = readingTime(n.content || "");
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
                className="group block h-full rounded-2xl bg-white border border-canvas-line/60 p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] hover:shadow-[0_16px_36px_-18px_rgba(15,23,42,0.18)] hover:border-emerald-200/70 transition-all duration-200"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider uppercase text-emerald-700/80">
                  <span className="inline-flex items-center gap-1.5"><BookOpen className="size-3.5" />{n.subject || "General"}</span>
                  <span className="text-canvas-ink/40">{relative(n.last_opened_at || n.updated_at || n.created_at)}</span>
                </div>
                <h3 className="mt-2 font-heading text-lg font-semibold text-canvas-ink line-clamp-2">{n.title}</h3>
                <p className="mt-1 text-sm text-canvas-ink/60 line-clamp-2">{(n.content || "").slice(0, 160)}</p>

                <div className="mt-4">
                  <div className="h-1.5 w-full rounded-full bg-emerald-50 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-400 transition-all"
                      style={{ width: `${pct}%` }}
                      aria-hidden
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-canvas-ink/55">
                    <span className="inline-flex items-center gap-1"><Clock className="size-3" />{mins} min read</span>
                    <span className="font-medium text-emerald-700 group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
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
