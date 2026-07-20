/**
 * Mind Maps — compact preview card.
 *
 * Reused by Classroom (chapter panel), Home Dashboard widget, Exam Hub
 * (syllabus row), and Analytics (Visual Learning section). Shows the
 * essentials: title, last edited, mastery, weak count, and an Open CTA.
 */
import { useNavigate } from "@tanstack/react-router";
import { Network, Clock, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  openMindMap,
  type MindMapContext,
  type MindMapSummary,
} from "@/lib/mind-maps/integration";

function relTime(ts: number | null) {
  if (!ts) return "—";
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  return `${d}d ago`;
}

export interface MindMapPreviewCardProps {
  summary: MindMapSummary;
  context: MindMapContext;
  className?: string;
  compact?: boolean;
}

export function MindMapPreviewCard({
  summary,
  context,
  className,
  compact,
}: MindMapPreviewCardProps) {
  const navigate = useNavigate();
  const mastery = summary.mastery != null ? Math.round(summary.mastery * 100) : null;

  return (
    <button
      type="button"
      onClick={() => openMindMap({ navigate }, { ...context, nodeId: context.nodeId })}
      className={cn(
        "group w-full text-left rounded-lg border border-border/60 bg-card/60 hover:bg-card transition-colors",
        compact ? "p-3" : "p-4",
        className,
      )}
      aria-label={`Open mind map ${summary.title}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-md bg-accent/40 p-2 text-foreground/70">
          <Network className="h-4 w-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">
              {summary.title}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" aria-hidden /> {relTime(summary.lastEditedAt)}
            </span>
            {mastery != null && <span>{mastery}% mastery</span>}
            <span>{summary.nodeCount} nodes</span>
            {summary.weakBranches > 0 && (
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <AlertTriangle className="h-3 w-3" aria-hidden />
                {summary.weakBranches} weak
              </span>
            )}
          </div>
        </div>
      </div>
    </button>
  );
}
