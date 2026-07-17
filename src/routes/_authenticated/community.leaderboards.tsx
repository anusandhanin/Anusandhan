import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Trophy } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import {
  AppCard,
  AppEmptyState,
  AppPageHeader,
  AppSection,
  AppSkeleton,
} from "@/components/app/ui";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getLeaderboard } from "@/lib/referrals.functions";

export const Route = createFileRoute("/_authenticated/community/leaderboards")({
  head: () => ({
    meta: [
      { title: "Leaderboards — Community" },
      {
        name: "description",
        content:
          "Global and seasonal ambassador leaderboards. See how your community ranks.",
      },
    ],
  }),
  component: LeaderboardsPage,
});

type Period = "weekly" | "monthly" | "all_time" | "current_season";

function LeaderboardsPage() {
  const [period, setPeriod] = useState<Period>("all_time");
  const fetchBoard = useServerFn(getLeaderboard);
  const board = useQuery({
    queryKey: ["community", "leaderboard", period],
    queryFn: () => fetchBoard({ data: { scope: "global", period, limit: 50 } }),
  });
  const rows = board.data?.rows ?? [];

  return (
    <AppShell>
      <PageCanvas>
      <AppPageHeader title="Leaderboards" subtitle="Track ambassador performance across seasons." />
      <AppSection>
        <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <TabsList>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="current_season">Season</TabsTrigger>
            <TabsTrigger value="all_time">All time</TabsTrigger>
          </TabsList>
        </Tabs>
      </AppSection>
      <AppSection>
        {board.isLoading ? (
          <AppSkeleton className="h-64" />
        ) : rows.length === 0 ? (
          <AppEmptyState
            icon={<Trophy className="h-6 w-6" />}
            title="No entries yet"
            description="Rankings appear as ambassadors qualify referrals."
          />
        ) : (
          <AppCard className="divide-y">
            {rows.map((r) => (
              <div key={r.user_id} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="w-8 text-sm font-semibold text-muted-foreground">
                    #{r.rank}
                  </span>
                  <div>
                    <div className="text-sm font-medium">{r.name ?? "Anonymous"}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.level.replace(/_/g, " ")}
                    </div>
                  </div>
                </div>
                <div className="text-sm font-semibold">
                  {r.qualified_referrals} qualified
                </div>
              </div>
            ))}
          </AppCard>
        )}
      </AppSection>
          </PageCanvas>
    </AppShell>
  );
}
