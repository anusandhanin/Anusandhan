/**
 * First-Run — Seven-Day Momentum plan.
 *
 * Renders the 7-day plan with today highlighted. Reuses Reveal for the
 * consistent mount motion.
 */

import { Link } from "@tanstack/react-router";
import { CheckCircle2, ArrowRight } from "lucide-react";

import { Reveal } from "@/components/ui/reveal";
import { MOMENTUM_PLAN, type FirstRunState } from "@/lib/first-run";

export function SevenDayMomentum({ state }: { state: FirstRunState }) {
  const today = state.planDayIndex;
  return (
    <section aria-labelledby="momentum-title" className="rounded-2xl border border-border bg-card p-5">
      <header>
        <h2 id="momentum-title" className="text-sm font-heading font-bold">
          Your first week
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          A gentle rhythm — one anchor action a day.
        </p>
      </header>

      <ol className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2">
        {MOMENTUM_PLAN.map((day, i) => {
          const isToday = i === today;
          const isPast = i < today;
          const done = day.successKey ? state.successCompleted[day.successKey] : isPast;
          return (
            <Reveal key={day.day} delay={i * 30}>
              <li>
                <Link
                  to={day.ctaTo}
                  className={`block rounded-xl border p-3 h-full transition ${
                    isToday
                      ? "border-brand/60 bg-brand/5 shadow-sm"
                      : done
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-border hover:border-brand/30 hover:bg-muted/40"
                  } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
                  aria-current={isToday ? "step" : undefined}
                  aria-label={`Day ${day.day}: ${day.title}`}
                >
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-muted-foreground">
                    <span>Day {day.day}</span>
                    {done && <CheckCircle2 className="size-3.5 text-emerald-600" aria-hidden />}
                  </div>
                  <div className="mt-1 text-sm font-heading font-semibold leading-tight">
                    {day.title}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                    {day.description}
                  </div>
                  {isToday && (
                    <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand">
                      {day.ctaLabel} <ArrowRight className="size-3" aria-hidden />
                    </div>
                  )}
                </Link>
              </li>
            </Reveal>
          );
        })}
      </ol>
    </section>
  );
}
