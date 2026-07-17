/**
 * HeroCard — the anchor of the workspace, built on canvas primitives.
 *
 * RC9: primary CTA and mission both flow through the RC8 orchestration
 * layer so Home speaks with the same voice as every other surface.
 * Local signals (mission generator, next-action resolver) are folded
 * in as *inputs* to `orchestrate()` — no local ranking logic remains.
 */
import { useQuery } from "@tanstack/react-query";
import { Play } from "lucide-react";
import { useMemo } from "react";
import { PageHero, PrimaryButton, Caption } from "@/components/canvas";
import { useAuth } from "@/lib/auth";
import { useRamanContext } from "@/lib/raman-context";
import { generateTodaysFocus } from "@/lib/raman-dashboard/mission";
import { resolveNextAction } from "@/lib/raman-dashboard/continue";
import { supabase } from "@/integrations/supabase/client";
import { useOrchestration, rc8Track } from "@/lib/rc8";
import type { ContinuitySnapshot, ContinuityEntry, ContinuityKind } from "@/lib/rc7";

export function HeroCard() {
  const { user } = useAuth();
  const ctx = useRamanContext();
  const baselineMission = generateTodaysFocus(ctx);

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

  const target = (ctx.si?.identity?.daily_study_minutes ?? 60) as number;
  const done = ctx.si?.performance?.study_time?.today_minutes ?? 0;
  const pct = Math.max(0, Math.min(100, Math.round((done / Math.max(target, 1)) * 100)));
  const remaining = Math.max(0, target - done);
  const complete = pct >= 100;

  // Build lightweight continuity from the existing next-action resolver so
  // the orchestrator can rank "resume" against everything else.
  const next = resolveNextAction(ctx, sessionQ.data ?? null);
  const continuity: ContinuitySnapshot | null = useMemo(() => {
    const kindMap: Record<string, ContinuityKind> = {
      chat: "conversation", chapter: "chapter", revision: "revision",
      quiz: "studio", upload: "studio", fresh: "conversation",
    };
    const kind = kindMap[next.kind] ?? "conversation";
    const entry: ContinuityEntry = {
      kind,
      id: sessionQ.data?.id ?? ctx.chapter?.slug ?? "next",
      title: next.title,
      subtitle: next.subtitle,
      href: next.href,
      updatedAt: sessionQ.data?.updated_at ?? new Date().toISOString(),
    };
    return { entries: { [kind]: entry }, updatedAt: entry.updatedAt };
  }, [next, sessionQ.data, ctx.chapter?.slug]);

  const revisionDueCount = ctx.si?.revision?.overdue?.length ?? 0;

  const { primary, mission } = useOrchestration({
    signals: {
      userId: user?.id ?? "anon",
      continuity,
      revisionDueCount,
      mission: complete ? null : {
        headline: baselineMission.headline,
        href: next.href,
        rationale: (baselineMission as { rationale?: string }).rationale,
      },
      streakDays: (ctx.si as { streak?: { current?: number } } | undefined)?.streak?.current ?? 0,
    },
    baselineMission: complete ? undefined : {
      headline: baselineMission.headline,
      href: next.href,
      rationale: (baselineMission as { rationale?: string }).rationale,
    },
  });

  const title = complete ? "Today's mission complete." : (mission?.headline ?? baselineMission.headline);
  const ctaHref = complete ? "/raman/tutor" : primary.href;
  const ctaLabel = complete ? "Revise a weak concept" : primary.label;

  return (
    <PageHero
      eyebrow="Today's mission"
      title={title}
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
          {mission?.adaptations && mission.adaptations.length > 0 && !complete ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {mission.adaptations.slice(0, 2).map((a) => (
                <span
                  key={a}
                  className="text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full bg-canvas-hairline text-canvas-ink/70"
                  title={adaptationExplain(a)}
                >
                  {adaptationLabel(a)}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      }
      primary={
        <span onClickCapture={() => rc8Track.accepted(primary.reason, primary.id)}>
          <PrimaryButton to={ctaHref}>
            <Play className="size-4" aria-hidden="true" /> {ctaLabel}
          </PrimaryButton>
        </span>
      }
    />
  );
}

function adaptationLabel(a: string): string {
  switch (a) {
    case "revision-backlog":       return "Revision first";
    case "mock-review-pending":    return "Mock review first";
    case "returning-after-break":  return "Welcome back";
    case "short-window":           return "Trimmed to fit";
    case "long-window":            return "Extended";
    case "streak-protect":         return "Streak-safe";
    case "weak-quiz":              return "Includes weak-quiz retry";
    default:                       return a;
  }
}
function adaptationExplain(a: string): string {
  switch (a) {
    case "revision-backlog":      return "Adjusted because revision is piling up.";
    case "mock-review-pending":   return "Prioritized because your last mock is unreviewed.";
    case "returning-after-break": return "Resumed after your study break.";
    case "short-window":          return "Shortened to fit the time you told us you have.";
    case "long-window":           return "Extended for the longer session you chose.";
    case "streak-protect":        return "Sized to keep your streak comfortable.";
    case "weak-quiz":             return "Includes a retry on a quiz that was rocky.";
    default:                      return a;
  }
}
