import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";
import { Award, Building2, MapPin, Sparkles, Trophy, Users } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import {
  PageCanvas,
  PageHero,
  Section,
  Surface,
  EmptyState,
  PrimaryButton,
  CanvasSkeleton,
  CanvasSkeletonGrid,
  Caption,
  Body,
  Heading,
} from "@/components/canvas";
import { SeasonBanner } from "@/components/growth/SeasonBanner";
import { emitGrowthEvent, GROWTH_EVENTS } from "@/integrations/analytics/growth-events";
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

function Metric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: typeof Users;
}) {
  return (
    <Surface tone="tinted" className="flex items-start gap-3">
      <div className="grid h-9 w-9 place-items-center rounded-full bg-white/70 text-canvas-ink/70">
        <Icon className="h-4 w-4" aria-hidden />
      </div>
      <div className="min-w-0">
        <Caption as="div">{label}</Caption>
        <Heading className="mt-0.5 !text-[1.35rem]">{value}</Heading>
      </div>
    </Surface>
  );
}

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
        <PageHero
          eyebrow="Community"
          title="Your circles"
          description="Your institution, city and state communities — all in one place."
        />

        {season.data ? (
          <Section>
            <SeasonBanner season={season.data} />
          </Section>
        ) : null}

        <Section eyebrow="Snapshot">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric
              label="Qualified referrals"
              value={String(progress?.qualified ?? 0)}
              icon={Users}
            />
            <Metric label="Ambassador level" value={currentLevel} icon={Award} />
            <Metric label="Communities" value={String(mine.data?.length ?? 0)} icon={Building2} />
            <Metric label="Global rank" value={rank ? `#${rank}` : "—"} icon={Trophy} />
          </div>
        </Section>

        <Section title="Your communities">
          <Body className="text-canvas-ink/65">
            Auto-derived from your profile. Update institution, city and state in Profile to join
            more.
          </Body>
          {mine.isLoading ? (
            <CanvasSkeletonGrid tiles={3} />
          ) : mine.data && mine.data.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="list">
              {mine.data.map((c) => {
                const Icon = c.kind === "city" || c.kind === "state" ? MapPin : Building2;
                return (
                  <li key={c.id}>
                    <Surface tone="tinted" className="h-full">
                      <div className="flex items-start gap-3">
                        <div className="grid h-9 w-9 place-items-center rounded-full bg-white/70 text-canvas-ink/70">
                          <Icon className="h-4 w-4" aria-hidden />
                        </div>
                        <div className="min-w-0 flex-1">
                          <Caption as="div" className="uppercase tracking-wide">
                            {c.kind}
                          </Caption>
                          <div className="truncate font-heading text-[15px] font-semibold text-canvas-ink">
                            {c.name}
                          </div>
                          <Link
                            to="/community/$slug"
                            params={{ slug: c.slug }}
                            className="mt-2 inline-block text-[13px] font-medium text-a-blue hover:underline"
                          >
                            View community →
                          </Link>
                        </div>
                      </div>
                    </Surface>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              title="No communities yet"
              description="Add your institution, city and state in your profile to join your communities automatically."
              action={<PrimaryButton to="/profile">Edit profile</PrimaryButton>}
            />
          )}
        </Section>

        <Section title="Quick links">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" role="list">
            <QuickLink
              to="/referrals"
              title="Invite friends"
              description="Share your referral link and track progress."
              icon={Sparkles}
            />
            <QuickLink
              to="/community/ambassadors"
              title="Ambassadors"
              description="Levels, perks and how to progress."
              icon={Award}
            />
            <QuickLink
              to="/community/leaderboards"
              title="Leaderboards"
              description="Global and seasonal rankings."
              icon={Trophy}
            />
          </ul>
        </Section>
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
    <li>
      <Link
        to={to}
        className="block rounded-[24px] transition motion-reduce:transition-none hover:bg-canvas-bg-alt/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-a-blue/60"
      >
        <Surface tone="tinted" className="h-full">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-a-blue/15 text-a-blue">
              <Icon className="h-4 w-4" aria-hidden />
            </div>
            <div className="min-w-0">
              <div className="font-heading text-[15px] font-semibold text-canvas-ink">{title}</div>
              <Caption as="p" className="mt-0.5">
                {description}
              </Caption>
            </div>
          </div>
        </Surface>
      </Link>
    </li>
  );
}

// Keep for future skeleton use; ensures tree-shakers keep import when needed.
void CanvasSkeleton;
