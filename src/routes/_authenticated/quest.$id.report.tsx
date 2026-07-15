/**
 * Raman Quest — Mastery Report.
 *
 * Post-quest summary. Reads back the attempt + per-room results so the
 * student sees accuracy, medal, XP, strengths, and next steps.
 */
import { createFileRoute, Link } from "@tanstack/react-router";
import { Trophy, Sparkles, ArrowRight, RotateCcw } from "lucide-react";
import { getQuest } from "@/lib/quest/quest.functions";
import { computeQuestSummary } from "@/lib/quest/scoring";
import { SectionHeader, StatTile, TimelineItem, ThemedEmptyState, ErrorState, classifyError } from "@/components/system";
import { COPY } from "@/lib/microcopy";
import { Button } from "@/components/ui/button";
import type { RoomResult, QuestMedal } from "@/lib/quest/types";

export const Route = createFileRoute("/_authenticated/quest/$id/report")({
  loader: ({ params }) => getQuest({ data: { questId: params.id } }),
  head: ({ loaderData }) => ({ meta: [
    { title: `Mastery Report — ${loaderData?.quest.title ?? "Quest"}` },
    { name: "description", content: "See how you did on this Raman Quest — accuracy, medal, and next steps." },
  ] }),
  component: MasteryReportPage,
  errorComponent: ({ error, reset }) => (
    <ErrorState kind={classifyError(error)}
      title="Report couldn't load"
      message={String(error?.message ?? error)}
      onRetry={reset} />
  ),
  notFoundComponent: () => <ThemedEmptyState kind="generic" title="Report not found" />,
});

const MEDAL_LABEL: Record<QuestMedal, string> = {
  bronze: "Bronze", silver: "Silver", gold: "Gold",
  diamond: "Diamond", master: "Master", legend: "Legend",
};

function MasteryReportPage() {
  const { quest, attempt, roomResults } = Route.useLoaderData();
  const results: RoomResult[] = roomResults.map((r) => ({
    accuracyPct: Number(r.accuracy_pct),
    timeMs: r.time_ms,
    hintsUsed: r.hints_used,
    correctItemCount: (r.raw_result as { correctItemCount?: number })?.correctItemCount ?? 0,
    totalItemCount: (r.raw_result as { totalItemCount?: number })?.totalItemCount ?? 0,
    conceptKeys: Array.isArray(r.concept_keys) ? r.concept_keys : [],
  }));
  const summary = computeQuestSummary(results);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <SectionHeader
        as="h1"
        eyebrow={<span className="inline-flex items-center gap-1"><Trophy className="size-3.5" aria-hidden /> Mastery Report</span>}
        title={quest.title}
        subtitle={attempt?.status === "completed" ? "Quest complete — here's how you did." : "Live summary of your progress."}
      />

      <section className="rounded-3xl border border-border bg-card p-6 text-center space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Medal earned</p>
        <p className="font-heading text-4xl font-semibold tracking-tight text-foreground">
          {MEDAL_LABEL[summary.medal]}
        </p>
        <p className="text-sm text-muted-foreground">+{summary.xpEarned} {COPY.terms.xp}</p>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatTile label={COPY.terms.accuracy} value={`${summary.accuracyPct}%`}
          tone={summary.accuracyPct >= 75 ? "success" : summary.accuracyPct >= 50 ? "primary" : "warning"} />
        <StatTile label="Avg time / room" value={`${Math.round(summary.avgTimeMs / 1000)}s`} />
        <StatTile label="Hints used" value={summary.hintsUsed} />
        <StatTile label="Rooms" value={results.length} />
      </div>

      <section className="rounded-3xl border border-border bg-card p-6">
        <SectionHeader as="h2" title="Per-room breakdown" className="mb-3" />
        <ol className="space-y-1">
          {quest.blueprint.rooms.map((room, i) => {
            const r = results[i];
            const tone = !r ? "muted" : r.accuracyPct >= 75 ? "success" : r.accuracyPct >= 50 ? "primary" : "warning";
            return (
              <TimelineItem
                key={room.id}
                title={room.title}
                description={room.role}
                timestamp={r ? `${Math.round(r.accuracyPct)}% · ${Math.round(r.timeMs / 1000)}s` : "Not attempted"}
                tone={tone}
                isLast={i === quest.blueprint.rooms.length - 1}
              />
            );
          })}
        </ol>
      </section>

      {(summary.strengths.length > 0 || summary.weaknesses.length > 0) && (
        <section className="grid gap-3 sm:grid-cols-2">
          {summary.strengths.length > 0 && (
            <div className="rounded-3xl border border-emerald-500/30 bg-emerald-500/5 p-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400 mb-2">
                <Sparkles className="inline size-3.5 mr-1" aria-hidden /> Strengths
              </p>
              <ul className="space-y-1 text-sm text-foreground">
                {summary.strengths.map((s) => <li key={s}>· {s}</li>)}
              </ul>
            </div>
          )}
          {summary.weaknesses.length > 0 && (
            <div className="rounded-3xl border border-amber-500/30 bg-amber-500/5 p-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-400 mb-2">
                Focus next on
              </p>
              <ul className="space-y-1 text-sm text-foreground">
                {summary.weaknesses.map((s) => <li key={s}>· {s}</li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button asChild variant="outline">
          <Link to="/quest/$id" params={{ id: quest.id }}>
            <RotateCcw className="size-4 mr-1" aria-hidden /> Replay
          </Link>
        </Button>
        <Button asChild>
          <Link to="/quest">
            Back to Quest Hub <ArrowRight className="size-4 ml-1" aria-hidden />
          </Link>
        </Button>
      </div>
    </div>
  );
}
