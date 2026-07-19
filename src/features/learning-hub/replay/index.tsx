/**
 * Learning Replay — Spotify Wrapped × GitHub history.
 *
 * Reconstructs the student's journey from LearningHubData.recent by
 * grouping into a chronological narrative and animating one beat at a
 * time. Pure client-side, no schema changes.
 */
import { useEffect, useMemo, useState } from "react";
import {
  Play,
  Pause,
  X,
  Sparkles,
  BookOpen,
  StickyNote,
  ClipboardList,
  MessageSquare,
  Repeat,
  Target,
  Award,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LearningHubData } from "@/lib/learning-engine.functions";

interface Beat {
  id: string;
  label: string;
  detail: string;
  icon: typeof Sparkles;
  tone: string;
  when: string;
}

function iconFor(evt: string, source: string | null): typeof Sparkles {
  const s = (source ?? "").toLowerCase();
  if (s.includes("notes")) return StickyNote;
  if (s.includes("flashcard")) return StickyNote;
  if (s.includes("quiz")) return ClipboardList;
  if (s.includes("mock")) return Target;
  if (s.includes("raman") || s.includes("doubt")) return MessageSquare;
  if (s.includes("mindmap")) return BookOpen;
  if (evt === "BOOKMARKED") return Sparkles;
  if (evt === "REVISED") return Repeat;
  return Award;
}

function toneFor(outcome: string | null) {
  if (outcome === "CORRECT") return "text-emerald-500 bg-emerald-500/10";
  if (outcome === "WRONG") return "text-rose-500 bg-rose-500/10";
  if (outcome === "SKIPPED") return "text-amber-500 bg-amber-500/10";
  return "text-primary bg-primary/10";
}

function humanWhen(iso: string) {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function buildBeats(data: LearningHubData): Beat[] {
  const recent = [...data.recent]
    .sort((a, b) => +new Date(a.occurred_at) - +new Date(b.occurred_at))
    .slice(-14); // last 14 events, oldest first for narrative

  const beats: Beat[] = recent.map((r) => ({
    id: r.id,
    label:
      r.mock_name ??
      r.topic ??
      r.subject ??
      r.event_type.replace(/_/g, " ").toLowerCase(),
    detail:
      r.outcome === "CORRECT"
        ? "Correct answer"
        : r.outcome === "WRONG"
          ? "Missed — logged for revision"
          : r.outcome === "SKIPPED"
            ? "Skipped"
            : r.event_type.replace(/_/g, " ").toLowerCase(),
    icon: iconFor(r.event_type, r.source),
    tone: toneFor(r.outcome),
    when: humanWhen(r.occurred_at),
  }));

  // Cap with a final "Mastered" beat if the student has a healthy streak.
  const acc = data.overview.questions_attempted
    ? Math.round(
        (data.overview.correct / data.overview.questions_attempted) * 100,
      )
    : 0;
  if (data.overview.streak_days >= 3 && acc >= 60) {
    beats.push({
      id: "capstone",
      label: `${acc}% accuracy · ${data.overview.streak_days}-day streak`,
      detail: "You're compounding. Keep the momentum.",
      icon: Award,
      tone: "text-primary bg-primary/10",
      when: "Now",
    });
  }
  return beats;
}

export function LearningReplaySection({ data }: { data: LearningHubData }) {
  const [open, setOpen] = useState(false);
  const beats = useMemo(() => buildBeats(data), [data]);

  return (
    <section aria-labelledby="replay-title" className="space-y-3">
      <div className="rounded-2xl border border-border/60 bg-gradient-to-br from-primary/[0.06] via-background to-background p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2
            id="replay-title"
            className="text-xl sm:text-2xl font-semibold tracking-tight flex items-center gap-2"
          >
            <Sparkles className="h-5 w-5 text-primary" aria-hidden="true" />
            Replay my learning
          </h2>
          <p className="text-sm text-muted-foreground max-w-md">
            Watch how your last {beats.length} moves unfolded — from first
            attempt to breakthrough.
          </p>
        </div>
        <Button
          onClick={() => setOpen(true)}
          disabled={beats.length < 3}
          className="gap-2"
          aria-label="Play learning replay"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          Play replay
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {open && <ReplayPlayer beats={beats} onClose={() => setOpen(false)} />}
    </section>
  );
}

function ReplayPlayer({ beats, onClose }: { beats: Beat[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    if (i >= beats.length - 1) return;
    const t = setTimeout(() => setI((v) => v + 1), 1600);
    return () => clearTimeout(t);
  }, [i, playing, beats.length]);

  const beat = beats[i]!;
  const Icon = beat.icon;
  const progress = ((i + 1) / beats.length) * 100;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Learning replay"
      className="fixed inset-0 z-50 bg-background/95 backdrop-blur-md flex flex-col animate-fade-in"
    >
      {/* Chrome */}
      <div className="flex items-center justify-between p-4 border-b border-border/60">
        <div className="text-xs text-muted-foreground uppercase tracking-wider font-medium">
          Beat {i + 1} of {beats.length} · {beat.when}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause" : "Play"}
          >
            {playing ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close replay"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-muted">
        <div
          className="h-full bg-primary transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Beat */}
      <div className="flex-1 flex items-center justify-center px-6">
        <div
          key={beat.id}
          className="w-full max-w-xl text-center space-y-6 animate-scale-in"
        >
          <div
            className={`mx-auto h-24 w-24 rounded-full flex items-center justify-center ${beat.tone}`}
          >
            <Icon className="h-12 w-12" aria-hidden="true" />
          </div>
          <div>
            <div className="text-3xl sm:text-4xl font-semibold tracking-tight capitalize">
              {beat.label}
            </div>
            <div className="mt-2 text-muted-foreground">{beat.detail}</div>
          </div>
        </div>
      </div>

      {/* Filmstrip */}
      <div className="p-4 border-t border-border/60">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {beats.map((b, idx) => (
            <button
              key={b.id}
              onClick={() => {
                setI(idx);
                setPlaying(false);
              }}
              aria-label={`Jump to beat ${idx + 1}`}
              className={`shrink-0 h-10 w-10 rounded-lg flex items-center justify-center transition-all ${
                idx === i
                  ? "ring-2 ring-primary scale-105"
                  : "opacity-50 hover:opacity-100"
              } ${b.tone}`}
            >
              <b.icon className="h-4 w-4" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
