/**
 * Raman Quest — Mastery Report route.
 *
 * Uses the shared MissionSuccess component so the layout stays consistent
 * with the player.
 */
import { createFileRoute } from "@tanstack/react-router";
import { getQuest } from "@/lib/quest/quest.functions";
import { MissionSuccess } from "@/components/quest/report/mission-success";
import { ErrorState, ThemedEmptyState, classifyError } from "@/components/system";
import type { QuestAttempt, QuestDefinition, RoomResult } from "@/lib/quest/types";

export const Route = createFileRoute("/_authenticated/quest/$id/report")({
  loader: ({ params }) => getQuest({ data: { questId: params.id } }),
  head: ({ loaderData }) => ({ meta: [
    { title: `Mission Success — ${loaderData?.quest.title ?? "Quest"}` },
    { name: "description", content: "See how you did on this Raman Quest — accuracy, medal, and next steps." },
  ] }),
  component: MasteryReportPage,
  errorComponent: ({ error, reset }) => (
    <ErrorState kind={classifyError(error)}
      title="Report couldn't load"
      body={String(error?.message ?? error)}
      onRetry={reset} />
  ),
  notFoundComponent: () => <ThemedEmptyState kind="generic" title="Report not found" />,
});

function MasteryReportPage() {
  const data = Route.useLoaderData() as { quest: QuestDefinition; attempt: QuestAttempt | null; roomResults: RoomResult[] };
  return <MissionSuccess quest={data.quest} attempt={data.attempt} roomResults={data.roomResults} />;
}
