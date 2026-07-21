import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, Bookmark, Download, Pin, PinOff, Printer, Share2, Star, StarOff,
  Clock, CalendarClock, Sparkles, Layers,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";

import { ProgressRing } from "@/features/notes/dashboard/ProgressRing";
import { AnimatedCounter } from "@/components/ui/animated-counter";
import {
  difficulty, lastReviewedLabel, masteryPercent, nextReviewDate, readingMinutes,
  readingProgress, subjectAccent,
} from "./derive";
import { useToggleFlag } from "./use-note";
import type { StudyNoteRow } from "./types";

type Props = {
  note: StudyNoteRow;
  onExport: () => void;
  onFocus: () => void;
};

export function StudyHeader({ note, onExport, onFocus }: Props) {
  const reduce = useReducedMotion();
  const accent = subjectAccent(note.subject);
  const pct = readingProgress(note);
  const mastery = masteryPercent(note);
  const next = nextReviewDate(note);
  const totalMin = readingMinutes(note.content, note.reading_time_minutes);
  const diff = difficulty(note);
  const toggle = useToggleFlag(note.id);

  const chips = [
    { icon: Clock,         label: `${totalMin} min read` },
    { icon: Sparkles,      label: `${mastery}% mastered` },
    { icon: CalendarClock, label: `Next: ${next.toLocaleDateString(undefined, { month: "short", day: "numeric" })}` },
    { icon: Layers,        label: diff },
    { icon: Clock,         label: `Reviewed ${lastReviewedLabel(note).toLowerCase()}` },
  ];

  return (
    <motion.header
      initial={reduce ? false : { opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
      className={`relative overflow-hidden rounded-2xl border border-canvas-line/60 bg-gradient-to-br ${accent.cover}`}
    >
      {/* soft decorative papers */}
      <div className="pointer-events-none absolute inset-0 opacity-40" aria-hidden>
        <div className="absolute -top-8 -right-6 size-40 rounded-3xl rotate-6 bg-white/60 shadow-sm" />
        <div className="absolute -top-4 right-24 size-32 rounded-3xl -rotate-3 bg-white/50 shadow-sm" />
        <div className="absolute bottom-4 left-6 size-16 rounded-xl rotate-3 bg-white/70 shadow-sm" />
      </div>

      <div className="relative p-6 md:p-8">
        {/* top row: back + actions */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <Link
            to="/notes"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/80 backdrop-blur px-3 py-1.5 text-[12px] font-medium text-canvas-ink/70 hover:text-canvas-ink hover:bg-white transition-colors ring-1 ring-white/60"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> Notes
          </Link>
          <div className="flex flex-wrap items-center gap-1.5">
            <HeaderIconButton
              label={note.pinned ? "Unpin" : "Pin"}
              active={note.pinned}
              onClick={() => toggle.mutate({ pinned: !note.pinned })}
              icon={note.pinned ? PinOff : Pin}
            />
            <HeaderIconButton
              label={note.favorited ? "Remove favorite" : "Favorite"}
              active={note.favorited}
              onClick={() => toggle.mutate({ favorited: !note.favorited })}
              icon={note.favorited ? StarOff : Star}
            />
            <HeaderIconButton label="Bookmark" icon={Bookmark} onClick={() => toast.success("Bookmarked")} />
            <HeaderIconButton
              label="Share"
              icon={Share2}
              onClick={async () => {
                const url = typeof window !== "undefined" ? window.location.href : "";
                try {
                  if (navigator.share) await navigator.share({ title: note.title, url });
                  else { await navigator.clipboard.writeText(url); toast.success("Link copied"); }
                } catch { /* user dismissed */ }
              }}
            />
            <HeaderIconButton label="Print" icon={Printer} onClick={() => window.print()} />
            <HeaderIconButton label="Export" icon={Download} onClick={onExport} />
            <button
              onClick={onFocus}
              className="ml-1 inline-flex items-center gap-1.5 rounded-full bg-canvas-ink text-white px-3 py-1.5 text-[12px] font-semibold hover:-translate-y-0.5 transition-transform shadow-[0_8px_20px_-10px_rgba(20,20,40,0.4)]"
            >
              <Sparkles className="size-3.5" aria-hidden /> Focus
            </button>
          </div>
        </div>

        {/* title row */}
        <div className="flex items-start gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-wider uppercase">
              <span className={`inline-flex items-center gap-1.5 rounded-full bg-white/85 backdrop-blur px-2.5 py-1 ${accent.ink} ring-1 ring-white/60`}>
                <span className={`size-1.5 rounded-full ${accent.dot}`} aria-hidden />
                {note.subject || "General"}
              </span>
              {note.topic ? (
                <span className="text-canvas-ink/55">{note.topic}</span>
              ) : null}
            </div>
            <h1 className="mt-3 font-heading text-3xl md:text-4xl font-bold text-canvas-ink leading-[1.1] tracking-tight">
              {note.title || "Untitled note"}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-canvas-ink/65">
              {chips.map((c, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  <c.icon className="size-3.5 text-canvas-ink/40" aria-hidden />
                  {c.label}
                </span>
              ))}
            </div>
          </div>
          <div className="hidden md:flex flex-col items-center gap-1 shrink-0 rounded-2xl bg-white/70 backdrop-blur ring-1 ring-white/60 p-3">
            <ProgressRing value={pct} size={68} stroke={6} />
            <div className="text-[10px] font-semibold uppercase tracking-wider text-canvas-ink/50">
              Reading
            </div>
            <div className="font-heading text-lg font-bold text-canvas-ink tabular-nums leading-none">
              <AnimatedCounter value={pct} />%
            </div>
          </div>
        </div>

        {/* thin reading progress line */}
        <div className="mt-6 h-1.5 w-full rounded-full bg-white/60 overflow-hidden ring-1 ring-white/50">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-lime-400"
            initial={reduce ? { width: `${pct}%` } : { width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            aria-hidden
          />
        </div>
      </div>
    </motion.header>
  );
}

function HeaderIconButton({
  icon: Icon, label, onClick, active,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick?: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`inline-grid place-items-center size-9 rounded-full backdrop-blur ring-1 transition-colors ${
        active
          ? "bg-emerald-100 ring-emerald-200 text-emerald-700"
          : "bg-white/80 ring-white/60 text-canvas-ink/65 hover:text-canvas-ink hover:bg-white"
      }`}
    >
      <Icon className="size-4" />
    </button>
  );
}
