// Ask Raman — Smart Next Step. Single primary recommendation surfaced
// after a meaningful assistant response. One CTA — never a wall.

import { ArrowRight, BookOpen, Brain, Layers, Map, RotateCcw, Target } from "lucide-react";
import type { NextStep } from "@/lib/ask-raman/coach";

const ICONS = {
  practice: Target, flashcards: Layers, mindmap: Map, revise: RotateCcw, continue: ArrowRight, read: BookOpen,
} as const;

export function SmartNextStep({ step, onPick }: { step: NextStep; onPick: (prompt: string) => void }) {
  const Icon = ICONS[step.icon] ?? Brain;
  return (
    <div className="mt-3 rounded-2xl border border-border/60 bg-brand-soft/40 px-3 py-2.5 flex items-center gap-3">
      <span className="size-9 shrink-0 rounded-xl bg-background grid place-items-center text-brand">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground">Next step</div>
        <div className="text-[13px] font-medium truncate">{step.label}</div>
        <div className="text-[11.5px] text-muted-foreground truncate">{step.detail}</div>
      </div>
      <button
        type="button"
        onClick={() => onPick(step.prompt)}
        className="shrink-0 h-9 px-3 rounded-xl bg-foreground text-background text-[12.5px] font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
      >
        Do it <ArrowRight className="size-3.5" />
      </button>
    </div>
  );
}
