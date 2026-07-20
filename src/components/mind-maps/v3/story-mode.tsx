/**
 * Mind Maps V3 — Story Mode player.
 *
 * Narrates a set of nodes (a single branch, a selected path, or the
 * whole map) at a chosen pace. Uses the Web Speech API when available
 * — silently degrades to a visual "current node" highlight otherwise.
 *
 * The parent supplies `onFocusNode(nodeId)` so the canvas can pulse
 * and centre each node in turn.
 */
import * as React from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Pause, Square, SkipForward, SkipBack, Volume2 } from "lucide-react";

export type StoryScope = "branch" | "path" | "map";

export interface StoryModeProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Ordered nodes to narrate. */
  nodes: { id: string; title: string }[];
  scope: StoryScope;
  onScopeChange?: (scope: StoryScope) => void;
  onFocusNode?: (nodeId: string) => void;
}

export function StoryMode({
  open, onOpenChange, nodes, scope, onScopeChange, onFocusNode,
}: StoryModeProps) {
  const [index, setIndex] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const speechSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const current = nodes[index];

  React.useEffect(() => {
    if (!open) { setPlaying(false); setIndex(0); }
  }, [open]);

  // Focus and (optionally) speak the current node whenever it changes.
  React.useEffect(() => {
    if (!open || !current) return;
    onFocusNode?.(current.id);
    if (!playing || !speechSupported) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(current.title);
      utter.rate = 0.95;
      utter.pitch = 1;
      utter.onend = () => {
        setIndex((i) => {
          if (i >= nodes.length - 1) { setPlaying(false); return i; }
          return i + 1;
        });
      };
      synth.speak(utter);
      return () => synth.cancel();
    } catch {
      /* silent fallback */
    }
  }, [open, current, playing, speechSupported, nodes.length, onFocusNode]);

  // Non-speech fallback: advance on a timer while playing.
  React.useEffect(() => {
    if (!playing || speechSupported) return;
    const id = setTimeout(() => {
      setIndex((i) => (i >= nodes.length - 1 ? (setPlaying(false), i) : i + 1));
    }, 2400);
    return () => clearTimeout(id);
  }, [playing, index, nodes.length, speechSupported]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md flex flex-col p-0 bg-[hsl(45_50%_98%)]">
        <SheetHeader className="px-6 pt-6 pb-3 border-b border-border/60">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <Volume2 className="h-4 w-4" aria-hidden /> Story mode
          </SheetTitle>
          <SheetDescription>
            Narrate this map at your own pace. Every step pulses on the canvas.
          </SheetDescription>
        </SheetHeader>

        <div className="p-4 border-b border-border/60" role="group" aria-label="Narration scope">
          <div className="grid grid-cols-3 gap-1.5">
            {(["branch", "path", "map"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scope === s}
                onClick={() => onScopeChange?.(s)}
                className={`h-8 rounded-md text-xs font-medium capitalize transition-colors ${
                  scope === s ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
                }`}
              >
                {s === "branch" ? "This branch" : s === "path" ? "Selected path" : "Full map"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {nodes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing to narrate — pick a scope with content.
            </p>
          ) : (
            <>
              <Badge variant="secondary" className="tabular-nums">
                {index + 1} / {nodes.length}
              </Badge>
              <article className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
                <h2 className="text-lg font-semibold leading-tight">{current?.title}</h2>
                {!speechSupported && (
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    Voice narration is unavailable in this browser — visual highlights only.
                  </p>
                )}
              </article>
              <ol className="space-y-1 max-h-64 overflow-y-auto pr-1" aria-label="Narration queue">
                {nodes.map((n, i) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => setIndex(i)}
                      className={`w-full text-left text-xs rounded-md px-2 py-1.5 transition-colors ${
                        i === index ? "bg-primary/10 text-foreground font-medium" : "text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {i + 1}. {n.title}
                    </button>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>

        <div
          role="toolbar"
          aria-label="Story mode playback"
          className="flex items-center justify-center gap-2 border-t border-border/60 px-4 py-3"
        >
          <Button variant="ghost" size="icon" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} aria-label="Previous node">
            <SkipBack className="h-4 w-4" />
          </Button>
          <Button size="icon" onClick={() => setPlaying((p) => !p)} disabled={nodes.length === 0} aria-label={playing ? "Pause" : "Play"}>
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => { setPlaying(false); setIndex(0); }} aria-label="Stop">
            <Square className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIndex((i) => Math.min(nodes.length - 1, i + 1))}
            disabled={index >= nodes.length - 1}
            aria-label="Next node"
          >
            <SkipForward className="h-4 w-4" />
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
