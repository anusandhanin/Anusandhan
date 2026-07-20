/**
 * Mind Maps V3 — Time Machine playback controls.
 *
 * Pure UI. Owns the play/pause/speed state locally; every tick fires
 * `onFrame(versionIndex)` so the parent can re-render the map from
 * that snapshot. Speed is 1×/2×/4× and interval scales inversely.
 */
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Pause, SkipBack, SkipForward, Gauge, X } from "lucide-react";
import { useReducedMotion } from "framer-motion";

const BASE_INTERVAL_MS = 900;

export interface TimeMachineProps {
  open: boolean;
  totalFrames: number;
  onFrame: (index: number) => void;
  onExit: () => void;
  /** Optional label shown next to the frame counter (e.g. version label). */
  frameLabel?: (index: number) => string;
  initialFrame?: number;
}

export function TimeMachine({
  open, totalFrames, onFrame, onExit, frameLabel, initialFrame = 0,
}: TimeMachineProps) {
  const reduce = useReducedMotion();
  const [frame, setFrame] = React.useState(initialFrame);
  const [playing, setPlaying] = React.useState(false);
  const [speed, setSpeed] = React.useState<1 | 2 | 4>(1);
  const timerRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const clampedTotal = Math.max(1, totalFrames);
  const isLast = frame >= clampedTotal - 1;

  const goto = React.useCallback((i: number) => {
    const bounded = Math.max(0, Math.min(clampedTotal - 1, i));
    setFrame(bounded);
    onFrame(bounded);
  }, [clampedTotal, onFrame]);

  React.useEffect(() => {
    if (!open) return;
    onFrame(frame);
    // Only on open — subsequent frame changes go through goto().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  React.useEffect(() => {
    if (!playing || reduce) return;
    const interval = BASE_INTERVAL_MS / speed;
    timerRef.current = setInterval(() => {
      setFrame((f) => {
        if (f >= clampedTotal - 1) {
          setPlaying(false);
          return f;
        }
        const next = f + 1;
        onFrame(next);
        return next;
      });
    }, interval);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [playing, speed, clampedTotal, onFrame, reduce]);

  if (!open) return null;

  return (
    <div
      role="toolbar"
      aria-label="Time machine playback"
      className="fixed left-1/2 bottom-6 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full border border-border/60 bg-card/95 backdrop-blur px-3 py-2 shadow-lg"
    >
      <Button
        variant="ghost"
        size="sm"
        onClick={() => goto(frame - 1)}
        disabled={frame === 0}
        aria-label="Previous version"
        className="h-8 w-8 p-0"
      >
        <SkipBack className="h-4 w-4" />
      </Button>
      <Button
        variant={playing ? "secondary" : "default"}
        size="sm"
        onClick={() => setPlaying((p) => !p && !isLast ? true : !p)}
        disabled={isLast && !playing}
        aria-label={playing ? "Pause playback" : "Play playback"}
        className="h-8 w-8 p-0"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => goto(frame + 1)}
        disabled={isLast}
        aria-label="Next version"
        className="h-8 w-8 p-0"
      >
        <SkipForward className="h-4 w-4" />
      </Button>

      <div className="mx-2 h-6 w-px bg-border/70" aria-hidden />

      <Badge variant="secondary" className="text-[11px] gap-1.5">
        <span className="font-semibold tabular-nums">
          {frame + 1}/{clampedTotal}
        </span>
        {frameLabel && (
          <span className="truncate max-w-32 text-muted-foreground">{frameLabel(frame)}</span>
        )}
      </Badge>

      <div className="flex items-center gap-1" role="group" aria-label="Playback speed">
        <Gauge className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
        {([1, 2, 4] as const).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={speed === s}
            onClick={() => setSpeed(s)}
            className={`h-7 min-w-7 px-1.5 rounded-md text-xs font-semibold transition-colors ${
              speed === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
            }`}
          >
            {s}×
          </button>
        ))}
      </div>

      <div className="mx-1 h-6 w-px bg-border/70" aria-hidden />
      <Button
        variant="ghost"
        size="sm"
        onClick={onExit}
        aria-label="Exit time machine"
        className="h-8 w-8 p-0"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
