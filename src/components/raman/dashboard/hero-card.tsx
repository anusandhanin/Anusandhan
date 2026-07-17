/**
 * HeroCard — the single dominant card above the fold.
 *
 * Merges welcome + today's goal + progress + primary "Continue Learning"
 * CTA into one calm hero. Contains the ONLY dominant progress bar on the
 * dashboard. Everything else uses numbers or chips.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Play, CalendarDays } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { generateTodaysFocus } from "@/lib/raman-dashboard/mission";
import { resolveNextAction } from "@/lib/raman-dashboard/continue";
import { firstName, greetingFor, heroSubcopy } from "@/lib/raman-dashboard/voice";
import { supabase } from "@/integrations/supabase/client";

export function HeroCard() {
  const { user } = useAuth();
  const ctx = useRamanContext();
  const mission = generateTodaysFocus(ctx);

  const sessionQ = useQuery({
    queryKey: ["hero-last-session", user?.id],
    enabled: !!user,
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("nova_sessions")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });
  const next = resolveNextAction(ctx, sessionQ.data ?? null);

  const target = (ctx.si?.identity?.daily_study_minutes ?? 60) as number;
  const done = ctx.si?.performance?.study_time?.today_minutes ?? 0;
  const pct = Math.max(0, Math.min(100, Math.round((done / Math.max(target, 1)) * 100)));

  const name = firstName(user);
  const greeting = greetingFor(name).replace(/\.$/, "");
  const complete = pct >= 100;

  return (
    <section
      aria-label="Today's goal"
      className="rounded-3xl border border-border/60 bg-card p-6 sm:p-8 shadow-sm motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300"
    >
      <p className="text-sm text-muted-foreground">{greeting}</p>
      <h1 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight">
        {complete ? "Today's mission complete." : mission.headline}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {complete ? "Excellent work. Rest, or stretch a little further." : "Ready to continue where you left off?"}
      </p>

      {/* The single dominant progress bar on the dashboard */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Today's goal
          </span>
          <span className="text-sm font-semibold tabular-nums">{pct}%</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-foreground rounded-full transition-[width] duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span>{done} of {target} min</span>
          {!complete && <span>Est. {mission.total_minutes} min remaining</span>}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {complete ? (
          <Link
            to="/raman/tutor"
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 motion-safe:active:scale-[0.98]"
          >
            <Play className="size-4" aria-hidden="true" /> Revise a weak concept
          </Link>
        ) : (
          <>
            <Link
              to={next.href}
              search={next.search as any}
              className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 motion-safe:active:scale-[0.98]"
            >
              <Play className="size-4" aria-hidden="true" /> Continue Learning
            </Link>
            <Link
              to="/raman/planner"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-transparent px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted/50 transition"
            >
              <CalendarDays className="size-4" aria-hidden="true" /> View today's plan
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
