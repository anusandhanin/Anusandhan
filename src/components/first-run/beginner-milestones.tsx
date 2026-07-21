/**
 * First-Run — Beginner Milestones.
 *
 * A small grid of first-week badges derived from existing signals. No
 * writes, no achievements-table changes — this is a projection.
 */

import { CheckCircle2, Lock } from "lucide-react";

import { Reveal } from "@/components/ui/reveal";
import { BEGINNER_MILESTONES, type FirstRunState } from "@/lib/first-run";

export function BeginnerMilestones({ state }: { state: FirstRunState }) {
  const unlocked = Object.values(state.milestonesUnlocked).filter(Boolean).length;
  return (
    <section aria-labelledby="milestones-title" className="rounded-2xl border border-border bg-card p-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h2 id="milestones-title" className="text-sm font-heading font-bold">
            Beginner milestones
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Small wins that add up.
          </p>
        </div>
        <span className="text-[11px] font-semibold text-muted-foreground" aria-live="polite">
          {unlocked} / {BEGINNER_MILESTONES.length}
        </span>
      </header>

      <ul className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {BEGINNER_MILESTONES.map((m, i) => {
          const done = state.milestonesUnlocked[m.key];
          return (
            <Reveal key={m.key} delay={i * 25}>
              <li
                className={`rounded-xl border p-3 flex flex-col gap-1 min-h-[92px] ${
                  done
                    ? "border-emerald-500/30 bg-emerald-500/5"
                    : "border-border bg-muted/30"
                }`}
                aria-label={`${m.title}${done ? " — unlocked" : " — locked"}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-lg" aria-hidden>{m.emoji}</span>
                  {done ? (
                    <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
                  ) : (
                    <Lock className="size-3.5 text-muted-foreground" aria-hidden />
                  )}
                </div>
                <div className="text-xs font-heading font-bold leading-tight">{m.title}</div>
                <div className="text-[10px] text-muted-foreground leading-snug">{m.description}</div>
              </li>
            </Reveal>
          );
        })}
      </ul>
    </section>
  );
}
