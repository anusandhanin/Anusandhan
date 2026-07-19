/**
 * Animated generation-stage indicator. Purely visual — the caller drives
 * the current stage; we advance automatically until `done` flips true.
 */
import { useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";

const STAGES = [
  "Understanding topic",
  "Extracting concepts",
  "Building knowledge graph",
  "Finding relationships",
  "Choosing layout",
  "Generating visual structure",
  "Selecting icons",
  "Balancing colors",
  "Preparing print layout",
  "Final rendering",
];

export function GenerationProgress({ done }: { done: boolean }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (done) { setI(STAGES.length); return; }
    if (i >= STAGES.length - 1) return;
    const t = setTimeout(() => setI((n) => n + 1), 550);
    return () => clearTimeout(t);
  }, [i, done]);

  return (
    <div className="rounded-2xl border border-black/10 bg-white/80 backdrop-blur p-6 max-w-md w-full space-y-3">
      <div className="text-sm font-bold">Raman is designing your infographic</div>
      <div className="space-y-1.5">
        {STAGES.map((s, idx) => {
          const state = idx < i ? "done" : idx === i && !done ? "active" : idx < STAGES.length && done ? "done" : "pending";
          return (
            <div key={s} className="flex items-center gap-2 text-[13px]">
              <span className={`size-4 grid place-items-center rounded-full ${
                state === "done" ? "bg-emerald-500 text-white"
                : state === "active" ? "bg-sky-500 text-white"
                : "bg-black/5 text-black/30"}`}>
                {state === "done" ? <Check className="size-2.5" /> : state === "active" ? <Loader2 className="size-2.5 animate-spin" /> : null}
              </span>
              <span className={state === "pending" ? "text-black/40" : "text-black/80"}>{s}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
