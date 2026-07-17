/**
 * HeroCard — the anchor of the workspace, built on canvas primitives.
 *
 * Only four things: today's mission, progress, time remaining, and the
 * single primary CTA. Borderless, warm, typographically confident —
 * matches the Home page hero shape.
 */
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { PageHero, PrimaryButton, Caption } from "@/components/canvas";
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
  const ctaSearch = complete ? undefined : next.search;
  const ctaLabel = complete ? "Revise a weak concept" : "Continue Learning";

  return (
    <PageHero
      eyebrow="Today's mission"
      title={complete ? "Today's mission complete." : mission.headline}
      meta={
        <div className="max-w-md">
          <div className="flex items-baseline justify-between">
            <Caption className="uppercase tracking-[0.14em] font-semibold">
              Today's goal
            </Caption>
            <span className="text-sm font-semibold tabular-nums text-canvas-ink">{pct}%</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-canvas-hairline overflow-hidden">
            <div
              className="h-full bg-canvas-ink rounded-full transition-[width] duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
          <Caption className="mt-2 block tabular-nums">
            {complete
              ? `${done} of ${target} min · goal reached`
              : `${done} of ${target} min · ${remaining} min remaining`}
          </Caption>
        </div>
      }
      primary={
        <PrimaryButton to={ctaHref} search={ctaSearch as any}>
          <Play className="size-4" aria-hidden="true" /> {ctaLabel}
        </PrimaryButton>
      }
    />
  );
}
