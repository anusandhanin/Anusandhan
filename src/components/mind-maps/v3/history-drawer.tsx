/**
 * Mind Maps V3 — History Drawer.
 *
 * Right-side sheet (bottom sheet on mobile via responsive class swap)
 * showing the map's evolution. Each version card exposes restore,
 * compare-with-current, and replay. Zero data mutations happen inside
 * this component — every action is a callback the route owns.
 */
import * as React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { History, RotateCcw, GitCompareArrows, Play, Sparkles, User, Wand2, Layers } from "lucide-react";
import { thumbTint, type RichVersion, type VersionSource } from "@/lib/mind-maps/v3/version-store";

const SOURCE_META: Record<VersionSource, { icon: React.ComponentType<{ className?: string }>; label: string }> = {
  ai:      { icon: Sparkles, label: "AI" },
  manual:  { icon: User,     label: "Manual" },
  restore: { icon: RotateCcw,label: "Restore" },
  merge:   { icon: Layers,   label: "Merge" },
  import:  { icon: Wand2,    label: "Import" },
};

export interface HistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  versions: RichVersion[];
  currentVersionId?: string | null;
  onRestore: (v: RichVersion) => void;
  onCompare: (v: RichVersion) => void;
  onReplay: (v: RichVersion) => void;
}

export function HistoryDrawer({
  open, onOpenChange, versions, currentVersionId, onRestore, onCompare, onReplay,
}: HistoryDrawerProps) {
  const ordered = React.useMemo(() => [...versions].reverse(), [versions]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md flex flex-col p-0 bg-[hsl(45_50%_98%)]"
      >
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border/60">
          <SheetTitle className="flex items-center gap-2 text-lg font-semibold">
            <History className="h-4 w-4" aria-hidden />
            Map history
          </SheetTitle>
          <SheetDescription>
            Every change to this map, oldest to newest. Nothing is ever lost.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <ol className="px-4 py-4 space-y-3" aria-label="Version history">
            {ordered.length === 0 && (
              <li className="text-sm text-muted-foreground px-2 py-6 text-center">
                No versions yet — edits will appear here as you build.
              </li>
            )}
            {ordered.map((v) => {
              const SourceIcon = SOURCE_META[v.meta.source].icon;
              const tint = thumbTint(v.meta.thumbSeed);
              const isCurrent = v.id === currentVersionId;
              return (
                <li
                  key={v.id}
                  className={`rounded-xl border border-border/60 bg-card p-3 transition-shadow hover:shadow-sm ${
                    isCurrent ? "ring-2 ring-primary/40" : ""
                  }`}
                >
                  <div className="flex gap-3">
                    <div
                      aria-hidden
                      className="h-16 w-16 shrink-0 rounded-lg flex items-center justify-center text-xs font-medium"
                      style={{ background: tint.bg, color: tint.ink }}
                    >
                      {v.meta.nodeCount}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground truncate">
                          {v.label}
                        </span>
                        {isCurrent && (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">Current</Badge>
                        )}
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 gap-1">
                          <SourceIcon className="h-3 w-3" aria-hidden />
                          {SOURCE_META[v.meta.source].label}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {new Date(v.createdAt).toLocaleString()}
                      </p>
                      <p className="text-xs text-foreground/80 mt-1 line-clamp-2">{v.meta.summary}</p>
                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-muted-foreground">
                        <span className="text-emerald-700">+{v.meta.branchesAdded}</span>
                        <span className="text-rose-700">−{v.meta.branchesRemoved}</span>
                      </div>
                    </div>
                  </div>
                  <Separator className="my-3" />
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onRestore(v)}
                      disabled={isCurrent}
                      className="h-7 gap-1.5 text-xs"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden /> Restore
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onCompare(v)}
                      className="h-7 gap-1.5 text-xs"
                    >
                      <GitCompareArrows className="h-3 w-3" aria-hidden /> Compare
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onReplay(v)}
                      className="h-7 gap-1.5 text-xs"
                    >
                      <Play className="h-3 w-3" aria-hidden /> Replay
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
