import { useState } from "react";
import { Flame, Clock, RotateCcw, AlertTriangle, Target, ChevronRight } from "lucide-react";
import type { ReadingStats } from "@/components/reader/intelligence/use-reading-tracker";
import type { WorkspaceModeResolution, WorkspaceMode } from "./use-workspace-mode";

type Props = {
  mode: WorkspaceModeResolution;
  stats: ReadingStats;
  pct: number;
  onSelectMode: (m: WorkspaceMode | null) => void;
};

const MODE_LABEL: Record<WorkspaceMode, string> = {
  reading: "Reading",
  practice: "Practice",
  revision: "Revision",
  deep: "Deep dive",
};

/**
 * Phase E — Persistent Learning Dock.
 * Compact, non-blocking; collapses to a pill in the bottom-left corner and
 * expands on hover/click. Reduced-motion aware.
 */
export function LearningDock({ mode, stats, pct, onSelectMode }: Props) {
  const [expanded, setExpanded] = useState(false);

  const readMin = Math.round(stats.secondsRead / 60);

  return (
    <div
      className="fixed left-4 bottom-4 z-30 select-none"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
    >
      <div
        className={
          "rounded-2xl border border-border/60 bg-background/85 backdrop-blur-xl shadow-lg " +
          "transition-[width,transform,opacity] duration-200 motion-reduce:transition-none " +
          (expanded ? "w-72 p-3" : "w-auto p-2")
        }
        role="region"
        aria-label="Learning dock"
      >
        {!expanded ? (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="flex items-center gap-2 text-xs font-semibold text-foreground/90 px-1.5"
            aria-label={`Learning dock — ${MODE_LABEL[mode.mode]} mode`}
          >
            <Target className="size-3.5 text-brand" />
            {MODE_LABEL[mode.mode]}
            <span className="text-muted-foreground font-normal">· {Math.round(pct * 100)}%</span>
          </button>
        ) : (
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold">
                <Target className="size-3.5 text-brand" />
                <span>{MODE_LABEL[mode.mode]} mode</span>
              </div>
              <span className="text-[10px] text-muted-foreground">{mode.reason}</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <DockStat icon={Clock} label={`${readMin}m read`} />
              <DockStat icon={Flame} label={`${stats.sessions} session${stats.sessions === 1 ? "" : "s"}`} />
              <DockStat icon={AlertTriangle} label={`${mode.weakCount} weak`} tone={mode.weakCount ? "warn" : undefined} />
              <DockStat icon={RotateCcw} label={mode.dueRevision ? "Revision due" : "No revision"} tone={mode.dueRevision ? "warn" : undefined} />
            </div>

            <div>
              <div className="text-[10px] font-medium text-muted-foreground mb-1">Progress</div>
              <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-brand transition-[width] duration-300 motion-reduce:transition-none"
                  style={{ width: `${Math.round(pct * 100)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="text-[10px] font-medium text-muted-foreground mb-1 flex items-center justify-between">
                <span>Switch mode</span>
                {mode.reason !== "Manual override" ? null : (
                  <button className="text-brand hover:underline" onClick={() => onSelectMode(null)}>Auto</button>
                )}
              </div>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(MODE_LABEL) as WorkspaceMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onSelectMode(m === mode.mode ? null : m)}
                    className={
                      "inline-flex items-center gap-1 h-7 px-2 rounded-md border text-[11px] transition-colors " +
                      (m === mode.mode
                        ? "border-brand/40 bg-brand/10 text-brand"
                        : "border-border text-muted-foreground hover:text-foreground hover:bg-muted")
                    }
                  >
                    {MODE_LABEL[m]}
                    {m === mode.mode && <ChevronRight className="size-3" />}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function DockStat({ icon: Icon, label, tone }: { icon: React.ComponentType<{ className?: string }>; label: string; tone?: "warn" }) {
  return (
    <div
      className={
        "flex items-center gap-1.5 rounded-lg border border-border/60 px-2 py-1.5 bg-card/60 " +
        (tone === "warn" ? "text-amber-500" : "text-foreground/80")
      }
    >
      <Icon className="size-3.5" />
      <span className="truncate">{label}</span>
    </div>
  );
}
