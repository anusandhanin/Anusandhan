import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Trophy } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import {
  PageCanvas,
  PageHero,
  Section,
  Surface,
  EmptyState,
  Caption,
  CanvasSkeletonList,
} from "@/components/canvas";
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
        <PageHero
          eyebrow="Community"
          title="Leaderboards"
          description="Track ambassador performance across seasons."
        />
        <Section>
          <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <TabsList aria-label="Leaderboard period">
              <TabsTrigger value="weekly">Weekly</TabsTrigger>
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
              <TabsTrigger value="current_season">Season</TabsTrigger>
              <TabsTrigger value="all_time">All time</TabsTrigger>
            </TabsList>
          </Tabs>
        </Section>
        <Section>
          {board.isLoading ? (
            <CanvasSkeletonList rows={8} />
          ) : rows.length === 0 ? (
            <EmptyState
              title="No entries yet"
              description="Rankings appear as ambassadors qualify referrals."
              illustration={
                <div className="grid h-full w-full place-items-center rounded-full bg-a-yellow/25 text-a-yellow-ink">
                  <Trophy className="h-8 w-8" aria-hidden />
                </div>
              }
            />
          ) : (
            <Surface tone="tinted" className="!p-0">
              <ol role="list" className="divide-y divide-canvas-hairline">
                {rows.map((r) => (
                  <li
                    key={r.user_id}
                    className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-8 shrink-0 text-right font-heading text-[13px] font-semibold text-canvas-ink/60 tabular-nums">
                        #{r.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-heading text-[14px] font-semibold text-canvas-ink">
                          {r.name ?? "Anonymous"}
                        </div>
                        <Caption as="div" className="capitalize">
                          {r.level.replace(/_/g, " ")}
                        </Caption>
                      </div>
                    </div>
                    <div className="font-heading text-[13px] font-semibold text-canvas-ink tabular-nums">
                      {r.qualified_referrals} qualified
                    </div>
                  </li>
                ))}
              </ol>
            </Surface>
          )}
        </Section>
      </PageCanvas>
    </AppShell>
  );
}
