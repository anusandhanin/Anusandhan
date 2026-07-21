import { motion, useReducedMotion } from "framer-motion";
import { Flame, Trophy, FilePlus2, Repeat2, Clock3 } from "lucide-react";
import { AnimatedCounter } from "@/components/ui/animated-counter";

import { derivedStreakStats } from "./note-derivations";
import type { StudyNote } from "./types";

/**
 * Compact horizontal streak strip. Uses `AnimatedCounter` for the KPIs so
 * they count up on entrance, matching the rest of the platform.
 */
export function StudyStreakWidget({ notes }: { notes: StudyNote[] }) {
  const reduce = useReducedMotion();
  const s = derivedStreakStats(notes);

  const items = [
    { label: "Current streak", value: s.currentStreak, suffix: "d", icon: Flame,    tint: "bg-orange-50",  ink: "text-orange-700" },
    { label: "Longest streak", value: s.longestStreak, suffix: "d", icon: Trophy,   tint: "bg-amber-50",   ink: "text-amber-700" },
    { label: "Notes created",  value: s.notesCreated,               icon: FilePlus2,tint: "bg-emerald-50", ink: "text-emerald-700" },
    { label: "Notes revised",  value: s.notesRevised,               icon: Repeat2,  tint: "bg-lime-50",    ink: "text-lime-700" },
    { label: "Hours studied",  value: s.hoursStudied, suffix: "h",  icon: Clock3,   tint: "bg-sky-50",     ink: "text-sky-700" },
  ] as const;

  return (
    <motion.section
      aria-labelledby="notes-streak"
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
      className="mt-10"
    >
      <h2 id="notes-streak" className="sr-only">Study streak</h2>
      <div className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-canvas-line/50">
          {items.map((it, i) => {
            const Icon = it.icon;
            return (
              <div key={it.label} className="flex items-center gap-3 p-4 sm:p-5">
                <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${it.tint} ${it.ink}`}>
                  <Icon className="size-5" aria-hidden />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/55">
                    {it.label}
                  </div>
                  <div className="mt-0.5 font-heading text-2xl font-bold text-canvas-ink tabular-nums">
                    <AnimatedCounter value={it.value} delay={i * 60} />
                    {"suffix" in it && it.suffix ? <span className="text-base text-canvas-ink/50 ml-0.5">{it.suffix}</span> : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.section>
  );
}
