/**
 * Mind Maps V3 — floating Learning Heatmap legend.
 *
 * Collapsed pill by default. Expands into a compact panel showing every
 * mastery tier, node counts, and the overall mastery percentage. Uses
 * icons + colours + labels so it never relies on colour alone (a11y).
 */
import * as React from "react";
import { ChevronUp, ChevronDown, CheckCircle2, RefreshCw, TriangleAlert, Circle, CircleDashed } from "lucide-react";
import { HEATMAP } from "@/lib/mind-maps/v3/heatmap";
import type { MasteryTier } from "@/lib/mind-maps/v3/types";
import type { MasterySummary } from "@/lib/mind-maps/v3/mastery-store";

const TIER_ORDER: MasteryTier[] = ["mastered", "review", "weak", "forgotten", "unseen"];

const TIER_ICON: Record<MasteryTier, React.ComponentType<{ className?: string }>> = {
  mastered: CheckCircle2,
  review: RefreshCw,
  weak: TriangleAlert,
  forgotten: Circle,
  unseen: CircleDashed,
};

export interface HeatmapLegendProps {
  open: boolean;
  summary: MasterySummary;
  onToggle: () => void;
}

export function HeatmapLegend({ open, summary, onToggle }: HeatmapLegendProps) {
  const pct = Math.round(summary.overall * 100);
  const [expanded, setExpanded] = React.useState(false);
  if (!open) return null;

  return (
    <div
      role="region"
      aria-label="Learning heatmap legend"
      className="absolute left-3 bottom-3 z-20 flex flex-col items-start gap-2"
    >
      {expanded && (
        <div
          className="bg-card/95 backdrop-blur ring-1 ring-border rounded-xl shadow-lg p-3 w-56 text-[11px] animate-in fade-in slide-in-from-bottom-2 duration-200"
          role="list"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-heading font-bold text-xs text-foreground">Learning Heatmap</span>
            <span className="text-[10px] font-semibold text-muted-foreground">{summary.total} nodes</span>
          </div>
          <div className="mb-2">
            <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
              <span>Overall mastery</span>
              <span className="font-semibold text-foreground">{pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-emerald-500 transition-all duration-700 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
          <ul className="space-y-1">
            {TIER_ORDER.map((t) => {
              const meta = HEATMAP[t];
              const Icon = TIER_ICON[t];
              const count = summary.counts[t];
              return (
                <li
                  key={t}
                  role="listitem"
                  className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-muted/60"
                  title={`${meta.label}: ${count} node${count === 1 ? "" : "s"}`}
                >
                  <span className={`size-2.5 rounded-full ${meta.dot}`} aria-hidden />
                  <Icon className={`size-3 ${meta.chipText}`} aria-hidden />
                  <span className="flex-1 text-foreground">{meta.label}</span>
                  <span className="font-semibold text-muted-foreground tabular-nums">{count}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        aria-label={expanded ? "Collapse heatmap legend" : "Expand heatmap legend"}
        className="flex items-center gap-2 bg-card/95 backdrop-blur ring-1 ring-border rounded-full pl-2.5 pr-2 py-1.5 text-[11px] font-semibold text-foreground shadow-md hover:bg-card transition"
      >
        <span className="flex -space-x-1" aria-hidden>
          {TIER_ORDER.slice(0, 5).map((t) => (
            <span key={t} className={`size-2.5 rounded-full ring-2 ring-card ${HEATMAP[t].dot}`} />
          ))}
        </span>
        <span>Heatmap · {pct}%</span>
        <span className="ml-1 text-muted-foreground">
          {expanded ? <ChevronDown className="size-3" /> : <ChevronUp className="size-3" />}
        </span>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onToggle(); }}
          className="ml-1 text-[10px] font-medium text-muted-foreground hover:text-foreground underline underline-offset-2"
          aria-label="Turn heatmap off"
        >
          off
        </button>
      </button>
    </div>
  );
}
