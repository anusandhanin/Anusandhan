import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Building2, MapPin, Sparkles, Trophy, Users } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import {
  AppButton,
  AppCard,
  AppEmptyState,
  AppPageHeader,
  AppSection,
  AppSkeleton,
  AppStatGrid,
} from "@/components/app/ui";
import { getMyCommunities } from "@/lib/community.functions";
import { getLeaderboard, getReferralDashboard } from "@/lib/referrals.functions";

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

  const progress = dash.data?.progress;
  const topRows = board.data ?? [];

  return (
    <AppShell>
      <AppPageHeader
        title="Community"
        subtitle="Your institution, city and state communities — all in one place."
      />

      <AppSection>
        <AppStatGrid
          items={[
            {
              label: "Qualified referrals",
              value: String(progress?.qualified ?? 0),
              icon: Users,
            },
            {
              label: "Ambassador level",
              value: (progress?.current_level ?? "explorer").replace(/_/g, " "),
              icon: Award,
            },
            {
              label: "Communities",
              value: String(mine.data?.length ?? 0),
              icon: Building2,
            },
            {
              label: "Global rank (top 10)",
              value: (() => {
                const r = topRows.find((x) => x.user_id === progress?.user_id);
                return r ? `#${r.rank}` : "—";
              })(),
              icon: Trophy,
            },
          ]}
        />
      </AppSection>

      <AppSection
        title="Your communities"
        description="Auto-derived from your profile. Update institution, city and state in Profile to join more."
      >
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
            action={
              <Link to="/profile">
                <AppButton size="sm">Edit profile</AppButton>
              </Link>
            }
          />
        )}
      </AppSection>

      <AppSection
        title="Quick links"
        description="Everything for growing and celebrating your community."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <QuickLink to="/referrals" title="Invite friends" description="Share your referral link and track progress." icon={Sparkles} />
          <QuickLink to="/community/ambassadors" title="Ambassadors" description="Levels, perks and how to progress." icon={Award} />
          <QuickLink to="/community/leaderboards" title="Leaderboards" description="Global and seasonal rankings." icon={Trophy} />
        </div>
      </AppSection>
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
