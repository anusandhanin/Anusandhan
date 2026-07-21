// Ask Raman — Learning Gap. "You may want to study these before continuing."

import { AlertTriangle } from "lucide-react";
import type { LearningGap as Gap } from "@/lib/ask-raman/coach";

export function LearningGap({ gaps, onPick }: { gaps: Gap[]; onPick: (prompt: string) => void }) {
  if (!gaps.length) return null;
  return (
    <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/60 px-3 py-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-800 inline-flex items-center gap-1.5">
        <AlertTriangle className="size-3.5" /> Prerequisites
      </div>
      <p className="text-[12.5px] text-amber-900/90 mt-0.5">You may want to study these before continuing.</p>
      <ul className="mt-2 space-y-1">
        {gaps.map((g) => (
          <li key={g.title}>
            <button
              type="button"
              onClick={() => onPick(g.prompt)}
              className="w-full text-left text-[12.5px] px-2 py-1.5 rounded-lg bg-background hover:bg-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
            >
              <span className="font-medium">{g.title}</span>
              <span className="text-muted-foreground"> — {g.reason}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
