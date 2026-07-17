/**
 * HeroCard — the anchor of the workspace.
 *
 * Only four things: today's mission, progress, time remaining,
 * and the single primary CTA (Continue Learning). No greeting,
 * no chips, no secondary buttons. Borderless — spacing carries
 * hierarchy, not a card outline.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { generateTodaysFocus } from "@/lib/raman-dashboard/mission";
import { resolveNextAction } from "@/lib/raman-dashboard/continue";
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
  const remaining = Math.max(0, target - done);
  const complete = pct >= 100;

  const ctaHref = complete ? "/raman/tutor" : next.href;
  const ctaSearch = complete ? undefined : (next.search as any);
  const ctaLabel = complete ? "Revise a weak concept" : "Continue Learning";

  return (
    <section aria-label="Today's mission" className="pt-8 sm:pt-16">
      <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight">
        {complete ? "Today's mission complete." : mission.headline}
      </h1>

      <div className="mt-8 sm:mt-10">

        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            Today's goal
          </span>
          <span className="text-sm font-semibold tabular-nums">{pct}%</span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-foreground rounded-full transition-[width] duration-500"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-2 text-xs text-muted-foreground tabular-nums">
          {complete
            ? `${done} of ${target} min · goal reached`
            : `${done} of ${target} min · ${remaining} min remaining`}
        </div>
      </div>

      <div className="mt-6">
        <Link
          to={ctaHref}
          search={ctaSearch}
          className="inline-flex items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition hover:opacity-90 motion-safe:active:scale-[0.98]"
        >
          <Play className="size-4" aria-hidden="true" /> {ctaLabel}
        </Link>
      </div>
    </section>
  );
}
