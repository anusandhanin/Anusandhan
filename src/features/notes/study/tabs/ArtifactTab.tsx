import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, type LucideIcon } from "lucide-react";

import type { StudyNoteRow } from "../types";

/**
 * Shared shell for artifact-linking tabs (Flashcards, Quiz, Mind Map,
 * Infographic, Practice). Each tab renders the same premium empty-state
 * pattern, deep-linking to the corresponding studio surface with note
 * context in the search params so the studio can prefill.
 */
export function ArtifactTab({
  note, icon: Icon, title, description, primary, secondary, tips, accent,
}: {
  note: StudyNoteRow;
  icon: LucideIcon;
  title: string;
  description: string;
  primary: { label: string; to: string; };
  secondary?: { label: string; to: string; };
  tips: string[];
  accent: { bg: string; ink: string; cover: string };
}) {
  const reduce = useReducedMotion();
  return (
    <div className="space-y-6">
      <motion.section
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className={`relative overflow-hidden rounded-2xl border border-canvas-line/60 bg-gradient-to-br ${accent.cover}`}
      >
        <div className="pointer-events-none absolute inset-0 opacity-40" aria-hidden>
          <div className="absolute -bottom-6 -right-4 size-32 rounded-3xl rotate-6 bg-white/60 shadow-sm" />
          <div className="absolute top-4 -right-6 size-20 rounded-2xl -rotate-3 bg-white/50" />
        </div>
        <div className="relative p-6 md:p-8">
          <div className={`inline-grid size-11 place-items-center rounded-xl ${accent.bg} ${accent.ink}`}>
            <Icon className="size-5" aria-hidden />
          </div>
          <h2 className="mt-4 font-heading text-2xl font-semibold text-canvas-ink">
            {title}
          </h2>
          <p className="mt-2 text-[14.5px] text-canvas-ink/70 max-w-prose">
            {description}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Link
              to={primary.to}
              search={{ source: "note", noteId: note.id, title: note.title } as never}
              className="inline-flex items-center gap-1.5 rounded-full bg-canvas-ink text-white px-4 py-2 text-sm font-semibold hover:-translate-y-0.5 transition-transform shadow-[0_10px_20px_-12px_rgba(20,20,40,0.45)]"
            >
              {primary.label} <ArrowRight className="size-4" />
            </Link>
            {secondary ? (
              <Link
                to={secondary.to}
                search={{ source: "note", noteId: note.id, title: note.title } as never}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/80 backdrop-blur ring-1 ring-white/60 px-4 py-2 text-sm font-medium text-canvas-ink hover:bg-white transition-colors"
              >
                {secondary.label}
              </Link>
            ) : null}
          </div>
        </div>
      </motion.section>

      <section className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-6">
        <div className="text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/55">
          What to expect
        </div>
        <ul className="mt-3 space-y-2">
          {tips.map((t, i) => (
            <li key={i} className="flex items-start gap-2 text-[14px] text-canvas-ink/75">
              <span className={`mt-1.5 inline-block size-1.5 rounded-full ${accent.ink}`} aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
