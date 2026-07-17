import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { Award, Building2, MapPin, Sparkles, Trophy, Users } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import {
  AppButton,
  AppCard,
  AppEmptyState,
  AppMetricCard,
  AppPageHeader,
  AppSection,
  AppSkeleton,
  AppStatGrid,
} from "@/components/app/ui";
import { SeasonBanner } from "@/components/growth/SeasonBanner";
import {
  emitGrowthEvent,
  GROWTH_EVENTS,
} from "@/integrations/analytics/growth-events";
import { getMyCommunities } from "@/lib/community.functions";
import { getLeaderboard, getReferralDashboard } from "@/lib/referrals.functions";
import { getActiveSeason } from "@/lib/seasons.functions";

export const Route = createFileRoute("/_authenticated/community")({
  head: () => ({
    meta: [
      { title: "Community — Anusandhan" },
      {
        name: "description",
        content:
          "Your Anusandhan community — institution circles, ambassadors, leaderboards, and seasonal campaigns.",
      },
    ],
  }),
  component: CommunityOverviewPage,
});

function CommunityOverviewPage() {
  const fetchMine = useServerFn(getMyCommunities);
  const fetchDash = useServerFn(getReferralDashboard);
  const fetchBoard = useServerFn(getLeaderboard);

  const mine = useQuery({ queryKey: ["community", "mine"], queryFn: () => fetchMine() });
  const dash = useQuery({
    queryKey: ["referrals", "dashboard"],
    queryFn: () => fetchDash({ data: {} }),
  });
  const board = useQuery({
    queryKey: ["community", "board", "global"],
    queryFn: () => fetchBoard({ data: { scope: "global", period: "all_time", limit: 10 } }),
  });

  const fetchSeason = useServerFn(getActiveSeason);
  const season = useQuery({
    queryKey: ["growth", "active-season"],
    queryFn: () => fetchSeason(),
  });

  const progress = dash.data?.progress;
  const currentLevel = dash.data?.level?.name ?? "Explorer";
  const rank = dash.data?.leaderboardPosition;
  void board.data;

  useEffect(() => {
    emitGrowthEvent(GROWTH_EVENTS.COMMUNITY_VIEWED, { surface: "overview" });
  }, []);

  return (
    <AppShell>
      <PageCanvas>
      <AppPageHeader
        title="Community"
        subtitle="Your institution, city and state communities — all in one place."
      />

      {season.data ? (
        <AppSection>
          <SeasonBanner season={season.data} />
        </AppSection>
      ) : null}


      <AppSection>
        <AppStatGrid>
          <AppMetricCard
            label="Qualified referrals"
            value={String(progress?.qualified ?? 0)}
            icon={<Users className="h-4 w-4" />}
          />
          <AppMetricCard
            label="Ambassador level"
            value={currentLevel}
            icon={<Award className="h-4 w-4" />}
          />
          <AppMetricCard
            label="Communities"
            value={String(mine.data?.length ?? 0)}
            icon={<Building2 className="h-4 w-4" />}
          />
          <AppMetricCard
            label="Global rank"
            value={rank ? `#${rank}` : "—"}
            icon={<Trophy className="h-4 w-4" />}
          />
        </AppStatGrid>
      </AppSection>

      <AppSection title="Your communities">
        <p className="-mt-3 text-sm text-muted-foreground">
          Auto-derived from your profile. Update institution, city and state in
          Profile to join more.
        </p>
        {mine.isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <AppSkeleton className="h-24" />
            <AppSkeleton className="h-24" />
          </div>
        ) : mine.data && mine.data.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mine.data.map((c) => {
              const Icon =
                c.kind === "city" || c.kind === "state" ? MapPin : Building2;
              return (
                <AppCard key={c.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="rounded-md bg-muted p-2 text-muted-foreground">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs uppercase tracking-wide text-muted-foreground">
                        {c.kind}
                      </div>
                      <div className="truncate text-sm font-medium">{c.name}</div>
                      <Link
                        to="/community/$slug"
                        params={{ slug: c.slug }}
                        className="mt-2 inline-block text-xs text-primary hover:underline"
                      >
                        View community →
                      </Link>
                    </div>
                  </div>
                </AppCard>
              );
            })}
          </div>
        ) : (
          <AppEmptyState
            icon={<Building2 className="h-6 w-6" />}
            title="No communities yet"
            description="Add your institution, city and state in your profile to join your communities automatically."
            primaryAction={
              <Link to="/profile">
                <AppButton size="sm">Edit profile</AppButton>
              </Link>
            }
          />
        )}
      </AppSection>

      <AppSection title="Quick links">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <QuickLink to="/referrals" title="Invite friends" description="Share your referral link and track progress." icon={Sparkles} />
          <QuickLink to="/community/ambassadors" title="Ambassadors" description="Levels, perks and how to progress." icon={Award} />
          <QuickLink to="/community/leaderboards" title="Leaderboards" description="Global and seasonal rankings." icon={Trophy} />
        </div>
      </AppSection>
          </PageCanvas>
    </AppShell>
  );
}

function QuickLink({
  to,
  title,
  description,
  icon: Icon,
}: {
  to: string;
  title: string;
  description: string;
  icon: typeof Sparkles;
}) {
  return (
    <Link to={to} className="block">
      <AppCard className="p-4 transition hover:border-primary/40">
        <div className="flex items-start gap-3">
          <div className="rounded-md bg-primary/10 p-2 text-primary">
            <Icon className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-medium">{title}</div>
            <div className="text-xs text-muted-foreground">{description}</div>
          </div>
        </div>
      </AppCard>
    </Link>
  );
}
