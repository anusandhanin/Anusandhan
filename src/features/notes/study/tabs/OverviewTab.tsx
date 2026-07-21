import { useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Clock, Radar, Sparkles } from "lucide-react";

import { AnimatedCounter } from "@/components/ui/animated-counter";
import {
  extractHeadings, masteryPercent, readingMinutes, readingProgress,
  timeRemaining, wordCount,
} from "../derive";
import { KnowledgeLinks } from "../KnowledgeLinks";
import type { StudyNoteRow } from "../types";

export default function OverviewTab({ note }: { note: StudyNoteRow }) {
  const reduce = useReducedMotion();
  const headings = useMemo(() => extractHeadings(note.content || ""), [note.content]);
  const summary = useMemo(() => firstParagraph(note.content || ""), [note.content]);

  const stats = [
    { label: "Reading progress", value: readingProgress(note), suffix: "%",   icon: BookOpen, tint: "bg-emerald-50 text-emerald-700" },
    { label: "Mastery",          value: masteryPercent(note),  suffix: "%",   icon: Sparkles, tint: "bg-amber-50 text-amber-700" },
    { label: "Time remaining",   value: timeRemaining(note),   suffix: "min", icon: Clock,    tint: "bg-sky-50 text-sky-700" },
    { label: "Total words",      value: wordCount(note.content), icon: Radar, tint: "bg-lime-50 text-lime-700" },
  ] as const;

  const readingTotal = readingMinutes(note.content, note.reading_time_minutes);

  return (
    <div className="space-y-8">
      {/* Summary card */}
      <motion.section
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-6 md:p-7"
      >
        <div className="text-[11px] font-semibold tracking-wider uppercase text-emerald-700 mb-2">
          Overview
        </div>
        <h2 className="font-heading text-2xl font-semibold text-canvas-ink">
          {note.title}
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-canvas-ink/75">
          {summary || "This note doesn't have an intro yet — open Detailed Reading to dive in."}
        </p>
        <div className="mt-4 text-[12px] text-canvas-ink/55">
          {readingTotal} min full read · {headings.length} sections
        </div>
      </motion.section>

      {/* KPIs */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <motion.div
              key={s.label}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: i * 0.04 }}
              className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-4 flex items-center gap-3"
            >
              <span className={`inline-grid size-10 place-items-center rounded-xl ${s.tint}`}>
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/55">
                  {s.label}
                </div>
                <div className="font-heading text-2xl font-bold text-canvas-ink tabular-nums">
                  <AnimatedCounter value={s.value} />
                  {"suffix" in s && s.suffix ? <span className="text-base text-canvas-ink/50 ml-0.5">{s.suffix}</span> : null}
                </div>
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* Sections at a glance */}
      {headings.length > 0 ? (
        <section className="rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] p-6">
          <h3 className="font-heading text-lg font-semibold text-canvas-ink mb-3">
            Sections at a glance
          </h3>
          <ol className="grid gap-2 sm:grid-cols-2">
            {headings.slice(0, 8).map((h, i) => (
              <li
                key={h.id}
                className="flex items-baseline gap-3 rounded-xl bg-canvas-bg/40 px-3 py-2"
              >
                <span className="text-[11px] font-semibold tabular-nums text-emerald-700 w-6">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-[13.5px] text-canvas-ink truncate">{h.text}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <KnowledgeLinks note={note} />
    </div>
  );
}

function firstParagraph(md: string): string {
  const cleaned = md
    .split(/\r?\n/)
    .filter((l) => !/^#{1,6}\s+/.test(l) && !/^```/.test(l))
    .join("\n")
    .trim();
  const para = cleaned.split(/\n\s*\n/)[0] || "";
  const stripped = para
    .replace(/\*\*|__/g, "")
    .replace(/\*|_/g, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .trim();
  return stripped.length > 320 ? stripped.slice(0, 320) + "…" : stripped;
}
