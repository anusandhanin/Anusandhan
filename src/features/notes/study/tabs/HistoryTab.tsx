import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, PenLine, Sparkles, type LucideIcon } from "lucide-react";

import { relativeTime } from "../derive";
import type { StudyNoteRow } from "../types";

type Entry = {
  id: string; label: string; title: string; at: string;
  icon: LucideIcon; tint: string; ink: string;
};

export default function HistoryTab({ note }: { note: StudyNoteRow }) {
  const reduce = useReducedMotion();
  const items = useMemo<Entry[]>(() => {
    const out: Entry[] = [];
    if (note.created_at) out.push({ id: "c", label: "Generated", title: note.title, at: note.created_at, icon: Sparkles, tint: "bg-emerald-50", ink: "text-emerald-700" });
    if (note.updated_at && note.updated_at !== note.created_at) {
      out.push({ id: "u", label: "Edited", title: note.title, at: note.updated_at, icon: PenLine, tint: "bg-sky-50", ink: "text-sky-700" });
    }
    if (note.last_opened_at) {
      out.push({ id: "o", label: "Opened", title: note.title, at: note.last_opened_at, icon: BookOpen, tint: "bg-lime-50", ink: "text-lime-700" });
    }
    return out.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [note]);

  return (
    <div className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-4 sm:p-6">
      <h2 className="font-heading text-lg font-semibold text-canvas-ink mb-4">Activity</h2>
      {items.length === 0 ? (
        <div className="text-[13px] text-canvas-ink/55 italic">No activity yet.</div>
      ) : (
        <ol className="relative">
          <div className="absolute left-[19px] top-3 bottom-3 w-px bg-canvas-line/60" aria-hidden />
          {items.map((e, i) => {
            const Icon = e.icon;
            return (
              <motion.li
                key={e.id}
                initial={reduce ? false : { opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.25, delay: i * 0.03 }}
                className="relative flex items-start gap-4 py-3"
              >
                <div className={`relative z-10 grid size-9 place-items-center rounded-xl ring-4 ring-white ${e.tint} ${e.ink}`}>
                  <Icon className="size-4" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] text-canvas-ink">
                    <span className={`font-semibold ${e.ink}`}>{e.label}</span>{" "}
                    <span className="text-canvas-ink/70">{e.title}</span>
                  </div>
                  <div className="text-[12px] text-canvas-ink/45 mt-0.5">{relativeTime(e.at)}</div>
                </div>
              </motion.li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
