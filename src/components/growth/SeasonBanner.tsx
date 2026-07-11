/**
 * SeasonBanner (P23.1).
 * Config-driven — no hardcoded seasons. Renders nothing when no active
 * seasonal campaign is present.
 */
import { Sparkles } from "lucide-react";
import type { ResolvedSeason } from "@/integrations/referrals/season-engine";
import { AppCard } from "@/components/app/ui";

export function SeasonBanner({ season }: { season: ResolvedSeason }) {
  if (!season.isSeasonal || !season.campaign) return null;

  return (
    <AppCard className="border-primary/40 p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-md bg-primary/10 p-2 text-primary">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs uppercase tracking-wide text-primary">
            Season · {season.seasonKey}
          </div>
          <div className="text-sm font-semibold">{season.campaign.name}</div>
          <div className="mt-1 text-xs text-muted-foreground">
            {season.rewardMultiplier > 1 ? (
              <span className="mr-2 rounded bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
                {season.rewardMultiplier}× rewards
              </span>
            ) : null}
            {season.daysRemaining !== null
              ? season.daysRemaining === 0
                ? "Ending today"
                : `${season.daysRemaining} day${season.daysRemaining === 1 ? "" : "s"} remaining`
              : "Ongoing"}
          </div>
        </div>
      </div>
    </AppCard>
  );
}
