import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import {
  Sparkles, BookOpen, Layers, ScrollText, Wand2, ArrowRight, type LucideIcon,
} from "lucide-react";

import { subjectAccent } from "./note-derivations";
import type { StudyNote } from "./types";

type Recommendation = {
  id: string;
  kind: "continue" | "generate" | "revise" | "flashcards" | "yesterday";
  title: string;
  reason: string;
  icon: LucideIcon;
  to: string;
  search?: Record<string, string>;
  accent: ReturnType<typeof subjectAccent>;
};

/**
 * Smart Raman recommendations. Deterministic ranking over the recent note
 * set: newest, oldest-touched, most-mature. Fully replaceable when the
 * recommendation-engine surface exposes per-note reasoning.
 */
export function RamanRecommends({ notes }: { notes: StudyNote[] }) {
  const reduce = useReducedMotion();
  const recs = useMemo<Recommendation[]>(() => build(notes), [notes]);

  return (
    <section aria-labelledby="raman-recommends" className="mt-10">
      <div className="mb-4 flex items-baseline justify-between">
        <div className="flex items-center gap-2">
          <Wand2 className="size-4 text-emerald-600" aria-hidden />
          <h2 id="raman-recommends" className="font-heading text-xl font-semibold text-canvas-ink">
            Raman Recommends
          </h2>
        </div>
        <span className="text-sm text-canvas-ink/55">Personalised for you</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {recs.map((r, i) => {
          const Icon = r.icon;
          return (
            <motion.div
              key={r.id}
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: i * 0.05, ease: [0.4, 0, 0.2, 1] }}
            >
              <Link
                to={r.to}
                search={r.search as never}
                className="group flex items-start gap-3 rounded-2xl bg-white border border-canvas-line/60 p-4 hover:shadow-[0_16px_36px_-18px_rgba(15,23,42,0.18)] hover:border-emerald-200/70 hover:-translate-y-0.5 transition-all duration-200"
              >
                <div className={`grid size-10 shrink-0 place-items-center rounded-xl ${r.accent.bg} ${r.accent.ink}`}>
                  <Icon className="size-5" aria-hidden />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-canvas-ink line-clamp-1">{r.title}</div>
                  <div className="mt-0.5 text-[13px] text-canvas-ink/60 line-clamp-2">{r.reason}</div>
                </div>
                <ArrowRight className="size-4 text-canvas-ink/30 group-hover:text-emerald-700 group-hover:translate-x-0.5 transition-all" aria-hidden />
              </Link>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

function build(notes: StudyNote[]): Recommendation[] {
  const out: Recommendation[] = [];
  const recent = notes[0];
  const older = [...notes]
    .filter(n => n.last_opened_at || n.updated_at)
    .sort((a, b) => new Date(a.last_opened_at || a.updated_at || 0).getTime()
                  - new Date(b.last_opened_at || b.updated_at || 0).getTime())[0];
  const withSubject = notes.find(n => n.subject);

  if (recent) {
    out.push({
      id: `rec-continue-${recent.id}`,
      kind: "continue",
      title: `Continue ${recent.title}`,
      reason: `You left off here — pick up where you paused.`,
      icon: BookOpen,
      to: "/notes/workspace",
      search: { id: recent.id },
      accent: subjectAccent(recent.subject),
    });
  }
  if (withSubject) {
    out.push({
      id: `rec-generate-${withSubject.id}`,
      kind: "generate",
      title: `Generate ${withSubject.subject} companion notes`,
      reason: `Raman can pull adjacent concepts from your syllabus into one page.`,
      icon: Sparkles,
      to: "/notes/workspace",
      search: { action: "topic", subject: withSubject.subject ?? "" },
      accent: subjectAccent(withSubject.subject),
    });
  }
  if (older && older.id !== recent?.id) {
    out.push({
      id: `rec-revise-${older.id}`,
      kind: "revise",
      title: `Revise ${older.title}`,
      reason: `You haven't opened this in a while — a quick review keeps it in memory.`,
      icon: ScrollText,
      to: "/notes/workspace",
      search: { id: older.id, mode: "revise" },
      accent: subjectAccent(older.subject),
    });
  }
  if (recent) {
    out.push({
      id: `rec-flash-${recent.id}`,
      kind: "flashcards",
      title: `Create flashcards from ${recent.title}`,
      reason: `Turn the key ideas into spaced-repetition cards.`,
      icon: Layers,
      to: "/flashcards",
      search: { source: "note", noteId: recent.id },
      accent: subjectAccent(recent.subject),
    });
  }
  if (out.length === 0) {
    out.push({
      id: "rec-start",
      kind: "generate",
      title: "Start with a topic",
      reason: "Type any chapter and Raman will draft a first note for you.",
      icon: Sparkles,
      to: "/notes/workspace",
      search: { action: "topic" },
      accent: subjectAccent(null),
    });
  }
  return out.slice(0, 4);
}
