import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Sparkles, PenLine, BookOpen, Share2, Download, HelpCircle, Layers, Network,
  type LucideIcon,
} from "lucide-react";

import { relativeTime } from "./note-derivations";
import type { StudyNote } from "./types";

type ActivityKind = "generated" | "edited" | "read" | "shared" | "exported" | "quiz" | "flashcards" | "mindmap";

type Activity = {
  id: string;
  kind: ActivityKind;
  title: string;
  at: string; // ISO
  icon: LucideIcon;
  tint: string;
  ink: string;
  line: string;
};

const KIND: Record<ActivityKind, Omit<Activity, "id" | "title" | "at">> = {
  generated:  { kind: "generated",  icon: Sparkles,   tint: "bg-emerald-50",  ink: "text-emerald-700",  line: "Generated" },
  edited:     { kind: "edited",     icon: PenLine,    tint: "bg-sky-50",      ink: "text-sky-700",      line: "Edited" },
  read:       { kind: "read",       icon: BookOpen,   tint: "bg-lime-50",     ink: "text-lime-700",     line: "Read" },
  shared:     { kind: "shared",     icon: Share2,     tint: "bg-violet-50",   ink: "text-violet-700",   line: "Shared" },
  exported:   { kind: "exported",   icon: Download,   tint: "bg-teal-50",     ink: "text-teal-700",     line: "Exported" },
  quiz:       { kind: "quiz",       icon: HelpCircle, tint: "bg-rose-50",     ink: "text-rose-700",     line: "Quiz generated" },
  flashcards: { kind: "flashcards", icon: Layers,     tint: "bg-amber-50",    ink: "text-amber-700",    line: "Flashcards generated" },
  mindmap:    { kind: "mindmap",    icon: Network,    tint: "bg-indigo-50",   ink: "text-indigo-700",   line: "Mind map generated" },
};

/**
 * Recent activity timeline. Derives entries from the note timestamps we
 * already have — every entry deep-links back into the note.
 */
export function RecentActivity({ notes }: { notes: StudyNote[] }) {
  const reduce = useReducedMotion();
  const items = useMemo<Activity[]>(() => buildTimeline(notes), [notes]);

  if (items.length === 0) return null;

  return (
    <section aria-labelledby="notes-activity" className="mt-10">
      <div className="mb-4 flex items-baseline justify-between">
        <h2 id="notes-activity" className="font-heading text-xl font-semibold text-canvas-ink">Recent Activity</h2>
        <span className="text-sm text-canvas-ink/55">Last 7 days</span>
      </div>

      <div className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
        <ol className="relative">
          <div className="absolute left-[27px] top-4 bottom-4 w-px bg-canvas-line/70" aria-hidden />
          {items.map((a, i) => {
            const Icon = a.icon;
            return (
              <motion.li
                key={a.id}
                initial={reduce ? false : { opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.28, delay: i * 0.03, ease: [0.4, 0, 0.2, 1] }}
                className="relative flex items-start gap-4 px-6 py-3.5"
              >
                <div className={`relative z-10 grid size-9 shrink-0 place-items-center rounded-xl ring-4 ring-white ${a.tint} ${a.ink}`}>
                  <Icon className="size-4" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] text-canvas-ink">
                    <span className={`font-semibold ${a.ink}`}>{a.line}</span>{" "}
                    <span className="text-canvas-ink/75">{a.title}</span>
                  </div>
                  <div className="text-[12px] text-canvas-ink/45 mt-0.5">{relativeTime(a.at)}</div>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

function buildTimeline(notes: StudyNote[]): Activity[] {
  const out: Activity[] = [];
  const week = 7 * 86_400_000;
  const now = Date.now();

  for (const n of notes) {
    if (n.last_opened_at && now - new Date(n.last_opened_at).getTime() < week) {
      out.push({ ...KIND.read, id: `read-${n.id}`, title: n.title, at: n.last_opened_at });
    }
    if (n.updated_at && n.updated_at !== n.created_at && now - new Date(n.updated_at).getTime() < week) {
      out.push({ ...KIND.edited, id: `edit-${n.id}`, title: n.title, at: n.updated_at });
    }
    if (n.created_at && now - new Date(n.created_at).getTime() < week) {
      out.push({ ...KIND.generated, id: `gen-${n.id}`, title: n.title, at: n.created_at });
    }
  }

  return out
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 8);
}
