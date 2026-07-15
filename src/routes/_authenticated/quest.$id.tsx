/**
 * Raman Quest — player route.
 */
import { createFileRoute } from "@tanstack/react-router";
import { getQuest } from "@/lib/quest/quest.functions";
import { QuestPlayer } from "@/components/quest/quest-player";
import { ErrorState, ThemedEmptyState, classifyError } from "@/components/system";

export const Route = createFileRoute("/_authenticated/quest/$id")({
  loader: ({ params }) => getQuest({ data: { questId: params.id } }),
  head: ({ loaderData }) => ({ meta: [
    { title: `${loaderData?.quest.title ?? "Quest"} — Raman Quest` },
    { name: "description", content: loaderData?.quest.subtitle ?? "A Raman-guided learning adventure." },
  ] }),
  component: QuestPlayerPage,
  errorComponent: ({ error, reset }) => (
    <ErrorState kind={classifyError(error)}
      title="This quest couldn't be opened"
      message={String(error?.message ?? error)}
      onRetry={reset} />
  ),
  notFoundComponent: () => <ThemedEmptyState kind="generic" title="Quest not found" />,
});

function QuestPlayerPage() {
  const { quest, attempt } = Route.useLoaderData();
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <QuestPlayer quest={quest} initialAttempt={attempt} />
    </div>
  );
}
