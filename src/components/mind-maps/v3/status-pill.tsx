/**
 * Mind Maps V3 — floating status pill.
 *
 * Small, always-visible chip that tells the learner which combination of
 * modes is currently active (Mind Map / Knowledge Graph, plus Heatmap,
 * Focus Path, and Revision overlays). Pinned near the toolbar.
 */
import * as React from "react";
import { Network, Workflow, Flame, Filter, EyeOff } from "lucide-react";

export interface MindMapStatusPillProps {
  viewMode: "mindmap" | "graph";
  heatmapOn: boolean;
  focusOn: boolean;
  revisionOn: boolean;
}

export function MindMapStatusPill({
  viewMode, heatmapOn, focusOn, revisionOn,
}: MindMapStatusPillProps) {
  const chips: { key: string; icon: React.ComponentType<{ className?: string }>; label: string; tone: string }[] = [];
  chips.push({
    key: "mode",
    icon: viewMode === "graph" ? Network : Workflow,
    label: viewMode === "graph" ? "Knowledge Graph" : "Mind Map",
    tone: "bg-amber-50 text-amber-900 ring-amber-200",
  });
  if (heatmapOn) chips.push({ key: "heat", icon: Flame, label: "Heatmap", tone: "bg-orange-50 text-orange-800 ring-orange-200" });
  if (focusOn) chips.push({ key: "focus", icon: Filter, label: "Focus Path", tone: "bg-sky-50 text-sky-800 ring-sky-200" });
  if (revisionOn) chips.push({ key: "rev", icon: EyeOff, label: "Revision", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200" });

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute left-3 top-3 z-20 flex flex-wrap gap-1.5"
    >
      {chips.map((c) => {
        const Icon = c.icon;
        return (
          <span
            key={c.key}
            className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full ring-1 ${c.tone} px-2.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur`}
          >
            <Icon className="size-3" aria-hidden />
            <span>{c.label}</span>
          </span>
        );
      })}
    </div>
  );
}
