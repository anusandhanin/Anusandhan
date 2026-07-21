// Ask Raman — Revision Coach. Surfaces Quick / Standard / Deep review
// options for a due topic.

import { CalendarClock } from "lucide-react";

type Depth = "quick" | "standard" | "deep";
const DEPTHS: { id: Depth; label: string; minutes: number; prompt: (t: string) => string }[] = [
  { id: "quick",    label: "Quick review",    minutes: 5,  prompt: (t) => `Quick 5-minute revision of ${t}: 6 bullets + 3 rapid MCQs.` },
  { id: "standard", label: "Standard review", minutes: 15, prompt: (t) => `Standard 15-minute revision of ${t}: recap + one worked example + 5 practice questions.` },
  { id: "deep",     label: "Deep revision",   minutes: 30, prompt: (t) => `Deep 30-minute revision of ${t}: full explanation, derivations, common mistakes, and 8 mixed-difficulty questions.` },
];

export function RevisionCoach({ topic, onPick }: { topic: string; onPick: (prompt: string) => void }) {
  return (
    <div className="mt-3 rounded-2xl border border-border/60 bg-card/60 px-3 py-2.5">
      <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1.5">
        <CalendarClock className="size-3.5" /> Revision recommended
      </div>
      <p className="text-[12.5px] mt-0.5">You've seen <span className="font-medium">{topic}</span> before — a review will strengthen recall.</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {DEPTHS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => onPick(d.prompt(topic))}
            className="text-[12px] px-2.5 py-1 rounded-full bg-muted hover:bg-brand-soft hover:text-brand transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            {d.label} <span className="text-muted-foreground">· {d.minutes}m</span>
          </button>
        ))}
      </div>
    </div>
  );
}
