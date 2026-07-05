// One chronological view of the student's session — used inside the Study
// Workspace and anywhere continuity should be visible. Reads the local
// continuity ledger; no server round-trips.

import { useMemo } from "react";
import {
  BookOpen,
  StickyNote,
  Layers,
  Target,
  ListChecks,
  AlertTriangle,
  Repeat,
  FileText,
  Compass,
  Network,
} from "lucide-react";
import type { ActivityEntry, ActivityKind } from "@/lib/learning-continuity";
import { getTodayTimeline, useLearningTimeline } from "@/lib/learning-continuity";

const ICONS: Record<ActivityKind, typeof BookOpen> = {
  lesson: BookOpen,
  notes: StickyNote,
  flashcards: Layers,
  quiz: Target,
  practice: ListChecks,
  mistakes: AlertTriangle,
  revision: Repeat,
  pdf: FileText,
  mission: Compass,
  mindmap: Network,
};

const LABELS: Record<ActivityKind, string> = {
  lesson: "Learned",
  notes: "Generated notes",
  flashcards: "Reviewed flashcards",
  quiz: "Completed quiz",
  practice: "Practised",
  mistakes: "Reviewed mistakes",
  revision: "Revised",
  pdf: "Studied PDF",
  mission: "Mission progress",
  mindmap: "Explored mind map",
};

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function LearningTimeline({
  todayOnly = true,
  compact = false,
  emptyHint = "Your learning journey will appear here as you study.",
  title = "Today's learning journey",
  limit = 12,
}: {
  todayOnly?: boolean;
  compact?: boolean;
  emptyHint?: string;
  title?: string;
  limit?: number;
}) {
  const live = useLearningTimeline();
  const entries = useMemo<ActivityEntry[]>(() => {
    const source = todayOnly ? getTodayTimeline() : live;
    return [...source].sort((a, b) => b.at - a.at).slice(0, limit);
  }, [live, todayOnly, limit]);

  if (!entries.length) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-card/40 px-4 py-6 text-center">
        <p className="text-[13px] text-muted-foreground">{emptyHint}</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/60 bg-card/60 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-heading text-sm font-semibold">{title}</h3>
        <span className="text-[11px] text-muted-foreground">{entries.length} step{entries.length === 1 ? "" : "s"}</span>
      </div>
      <ol className="relative pl-6 space-y-3 before:absolute before:left-2 before:top-1 before:bottom-1 before:w-px before:bg-border/70">
        {entries.map((e) => {
          const Icon = ICONS[e.kind] ?? BookOpen;
          return (
            <li key={e.id} className="relative">
              <span className="absolute -left-4 top-0.5 grid size-5 place-items-center rounded-full bg-brand-soft text-brand ring-2 ring-card">
                <Icon className="size-3" aria-hidden />
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-[11px] font-mono text-muted-foreground shrink-0 tabular-nums">
                  {formatTime(e.at)}
                </span>
                <span className="text-[12px] font-semibold text-foreground truncate">
                  {LABELS[e.kind]}
                </span>
              </div>
              {!compact && (
                <div className="text-[12px] text-muted-foreground truncate">
                  {e.title}
                  {e.context?.topic && (
                    <span className="ml-1 text-muted-foreground/70">· {e.context.topic}</span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
