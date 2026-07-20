/**
 * Mind Maps V3 — Branch Diff Viewer.
 *
 * Renders a `NodeChange[]` list with clear semantic colors.
 * Green = added, amber = modified, rose = removed. Click reveals why.
 */
import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Plus, Minus, Pencil } from "lucide-react";
import type { NodeChange, DiffSummary } from "@/lib/mind-maps/v3/diff";

interface StyleTuple { chip: string; dot: string; row: string; label: string; }

const KIND_STYLES: Record<NodeChange["kind"], StyleTuple> = {
  added:     { chip: "bg-emerald-50 text-emerald-800 border-emerald-200",
               dot: "bg-emerald-500",
               row: "hover:bg-emerald-50/60",
               label: "Added" },
  modified:  { chip: "bg-amber-50 text-amber-900 border-amber-200",
               dot: "bg-amber-500",
               row: "hover:bg-amber-50/60",
               label: "Modified" },
  removed:   { chip: "bg-rose-50 text-rose-800 border-rose-200",
               dot: "bg-rose-500",
               row: "hover:bg-rose-50/60",
               label: "Removed" },
  unchanged: { chip: "bg-muted text-muted-foreground border-border/60",
               dot: "bg-muted-foreground/40",
               row: "hover:bg-muted/40",
               label: "Unchanged" },
};

export interface DiffViewerProps {
  changes: NodeChange[];
  summary: DiffSummary;
  onNodeClick?: (change: NodeChange) => void;
  showUnchanged?: boolean;
}

export function DiffViewer({ changes, summary, onNodeClick, showUnchanged = false }: DiffViewerProps) {
  const visible = showUnchanged ? changes : changes.filter((c) => c.kind !== "unchanged");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5" aria-label="Diff summary">
        <SummaryChip icon={Plus} label="Added" count={summary.added} tone={KIND_STYLES.added.chip} />
        <SummaryChip icon={Pencil} label="Modified" count={summary.modified} tone={KIND_STYLES.modified.chip} />
        <SummaryChip icon={Minus} label="Removed" count={summary.removed} tone={KIND_STYLES.removed.chip} />
      </div>

      <ScrollArea className="max-h-96 rounded-lg border border-border/60 bg-card">
        <ul role="list" className="divide-y divide-border/50">
          {visible.length === 0 && (
            <li className="px-3 py-6 text-sm text-center text-muted-foreground">
              No differences to show.
            </li>
          )}
          {visible.map((c) => {
            const style = KIND_STYLES[c.kind];
            return (
              <li key={`${c.kind}:${c.id}`} className={`px-3 py-2 flex items-center gap-3 ${style.row}`}>
                <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-foreground truncate">{c.title}</div>
                  {c.previousTitle && c.previousTitle !== c.title && (
                    <div className="text-[11px] text-muted-foreground truncate">was: {c.previousTitle}</div>
                  )}
                </div>
                <Popover>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      onClick={() => onNodeClick?.(c)}
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${style.chip}`}
                      aria-label={`Why ${c.title} is ${style.label}`}
                    >
                      {style.label}
                    </button>
                  </PopoverTrigger>
                  <PopoverContent side="left" className="w-64 text-sm">
                    <p className="font-semibold mb-1">{style.label}</p>
                    <p className="text-muted-foreground">{c.reason}</p>
                  </PopoverContent>
                </Popover>
              </li>
            );
          })}
        </ul>
      </ScrollArea>
    </div>
  );
}

function SummaryChip({
  icon: Icon, label, count, tone,
}: { icon: React.ComponentType<{ className?: string }>; label: string; count: number; tone: string }) {
  return (
    <Badge variant="outline" className={`gap-1 ${tone}`}>
      <Icon className="h-3 w-3" aria-hidden />
      {count} {label.toLowerCase()}
    </Badge>
  );
}
