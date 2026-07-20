/**
 * Mind Maps V3 — progressive branch indicator.
 *
 * Non-blocking, absolutely-positioned overlay anchored to a node while
 * a streaming branch generation is in progress. Shows each phase from
 * `streaming-branch.ts` with a spinner → checkmark transition. The rest
 * of the canvas stays fully interactive.
 */
import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2, Check, Sparkles } from "lucide-react";
import type { StreamPhase } from "@/lib/mind-maps/v3/streaming-branch";
import { PHASE_LABELS, STREAM_ORDER } from "@/lib/mind-maps/v3/streaming-branch";

export interface BranchProgressProps {
  active: boolean;
  currentPhase: StreamPhase;
  completedPhases: StreamPhase[];
  /** Position on the canvas — parent supplies world-space or screen-space. */
  style?: React.CSSProperties;
  nodeTitle?: string;
}

const VISIBLE_ORDER: StreamPhase[] = STREAM_ORDER.filter((p) => p !== "thinking" && p !== "done");

export function BranchProgressIndicator({
  active, currentPhase, completedPhases, style, nodeTitle,
}: BranchProgressProps) {
  const reduce = useReducedMotion();
  if (!active) return null;

  return (
    <motion.aside
      role="status"
      aria-live="polite"
      aria-label={`Generating branch for ${nodeTitle ?? "selected node"}`}
      initial={reduce ? { opacity: 1 } : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
      style={style}
      className="pointer-events-none absolute z-40 min-w-52 max-w-64 rounded-2xl border border-border/60 bg-card/95 backdrop-blur px-3 py-2.5 shadow-lg"
    >
      <header className="flex items-center gap-1.5 mb-1.5">
        <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden />
        <span className="text-xs font-semibold">
          {currentPhase === "thinking" ? "Thinking…" : "Generating branch"}
        </span>
        {!reduce && currentPhase !== "done" && (
          <motion.span
            aria-hidden
            className="ml-auto h-1.5 w-1.5 rounded-full bg-primary/60"
            animate={{ scale: [1, 1.5, 1], opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 1.2, repeat: Infinity, ease: [0.4, 0, 0.2, 1] }}
          />
        )}
      </header>
      <ol className="space-y-0.5">
        {VISIBLE_ORDER.map((phase) => {
          const done = completedPhases.includes(phase);
          const isCurrent = phase === currentPhase;
          return (
            <li key={phase} className="flex items-center gap-2 text-[11px]">
              {done ? (
                <Check className="h-3 w-3 text-emerald-600" aria-hidden />
              ) : isCurrent ? (
                <Loader2 className="h-3 w-3 text-primary animate-spin" aria-hidden />
              ) : (
                <span className="h-3 w-3 rounded-full border border-border" aria-hidden />
              )}
              <span className={done ? "text-muted-foreground line-through" : isCurrent ? "text-foreground font-medium" : "text-muted-foreground"}>
                {PHASE_LABELS[phase]}
              </span>
            </li>
          );
        })}
      </ol>
    </motion.aside>
  );
}
