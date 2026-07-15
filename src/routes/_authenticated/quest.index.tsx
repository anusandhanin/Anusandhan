/**
 * Raman Quest — Quest Hub.
 *
 * Lists the student's generated quests + in-progress attempts, with a
 * generator control that turns any topic into an adventure on demand.
 */
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useState } from "react";
import { Sparkles, Compass, Play, RefreshCw, Telescope } from "lucide-react";
import { generateQuest, listQuests } from "@/lib/quest/quest.functions";
import type { QuestAttempt, QuestDefinition } from "@/lib/quest/types";
import { SectionHeader, StatTile, ThemedEmptyState, ThemedLoader, ErrorState, classifyError } from "@/components/system";
import { COPY } from "@/lib/microcopy";
import { MOTION } from "@/lib/motion-tokens";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { WeeklyMegaQuest } from "@/components/quest/mega/weekly-mega-quest";
import { CollectionsGrid } from "@/components/quest/collections/collections-grid";
import { deriveCollections } from "@/lib/quest/collections";
import { ModePicker } from "@/components/quest/hub/mode-picker";
import { DailyJourneyCard } from "@/components/quest/daily/daily-journey-card";
import { recipeFor, type QuestMode } from "@/lib/quest/composer";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/quest/")({
  head: () => ({ meta: [
    { title: "Raman Quest — Anusandhan" },
    { name: "description", content: "Turn any chapter, PDF, or topic into a playable learning adventure with Raman as your mentor." },
  ] }),
  component: QuestHubPage,
  errorComponent: ({ error, reset }) => {
    const kind = classifyError(error);
    return <ErrorState kind={kind} title="Quest Hub couldn't load" body={String(error?.message ?? error)} onRetry={reset} />;
  },
  notFoundComponent: () => <ThemedEmptyState kind="generic" title="Quest not found" />,
});

function QuestHubPage() {
  const router = useRouter();
  const list = useServerFn(listQuests);
  const generate = useServerFn(generateQuest);
  const [state, setState] = useState<{ quests: QuestDefinition[]; attempts: QuestAttempt[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<Error | null>(null);
  const [creating, setCreating] = useState(false);
  const [topic, setTopic] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true); setErr(null);
    try {
      const res = await list({});
      setState(res);
    } catch (e) {
      setErr(e as Error);
    } finally {
      setLoading(false);
    }
  }, [list]);

  useEffect(() => { refresh(); }, [refresh]);

  const handleGenerate = async (mode: QuestMode | null = null, overrideLabel?: string) => {
    const recipe = mode ? recipeFor(mode) : null;
    const label = (overrideLabel ?? topic.trim()) || (recipe ? `${recipe.label} — today's revision` : "Today's revision");
    setCreating(true);
    try {
      const quest = await generate({
        data: {
          sourceKind: "manual",
          sourceLabel: label,
          difficulty: recipe?.difficulty ?? "balanced",
          roomCount: recipe?.roomCount,
        },
      });
      router.navigate({ to: "/quest/$id", params: { id: quest.id } });
    } catch (e) {
      setErr(e as Error);
    } finally {
      setCreating(false);
    }
  };

  const inProgress = (state?.attempts ?? []).filter((a) => a.status === "in_progress");
  const completed = (state?.attempts ?? []).filter((a) => a.status === "completed");
  const totalXp = completed.reduce((s, a) => s + a.xpEarned, 0);
  const avgAcc = completed.length
    ? Math.round(completed.reduce((s, a) => s + (a.accuracyPct ?? 0), 0) / completed.length)
    : 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6">
      <SectionHeader
        as="h1"
        eyebrow={<span className="inline-flex items-center gap-1"><Compass className="size-3.5" aria-hidden /> {COPY.terms.raman} Quest</span>}
        title="Turn any chapter into an adventure"
        subtitle="Raman generates 5-room quests calibrated to your syllabus and shows you exactly how well you learned."
        action={
          <Button variant="ghost" size="sm" onClick={refresh} aria-label="Refresh quest list">
            <RefreshCw className={cn("size-4", loading && "motion-safe:animate-spin")} aria-hidden />
          </Button>
        }
      />

      <DailyJourneyCard onSelect={(mode) => handleGenerate(mode)} disabled={creating} />

      <WeeklyMegaQuest />

      <section
        className={cn(
          "rounded-3xl border border-border bg-card p-5 sm:p-6 transition-colors",
          MOTION.base,
        )}
        aria-label="Create a new quest"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor="quest-topic" className="text-xs uppercase tracking-wide text-muted-foreground">
              What should today's quest be about?
            </Label>
            <Input
              id="quest-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Photosynthesis · Fundamental Rights · Kinematics"
            />
          </div>
          <Button onClick={() => handleGenerate(null)} disabled={creating} aria-label="Generate quest">
            <Sparkles className="size-4 mr-1" aria-hidden />
            {creating ? "Weaving your quest…" : "Generate quest"}
          </Button>
        </div>
      </section>

      <ModePicker onSelect={(mode) => handleGenerate(mode)} disabled={creating} />

      <div className="flex justify-end">
        <Button asChild variant="ghost" size="sm">
          <Link to="/quest/observatory" aria-label="Open the Observatory">
            <Telescope className="size-4 mr-1" aria-hidden /> Open Observatory
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatTile label="Quests" value={state?.quests.length ?? 0} tone="primary" />
        <StatTile label="Completed" value={completed.length} tone={completed.length > 0 ? "success" : "default"} />
        <StatTile label="Avg accuracy" value={`${avgAcc}%`} />
        <StatTile label={COPY.terms.xp} value={totalXp} tone="success" />
      </div>

      {err && (
        <ErrorState
          kind={classifyError(err)}
          title="Couldn't load your quests"
          body={err.message}
          onRetry={refresh}
        />
      )}

      {loading && !state && <ThemedLoader kind="notebook" label="Loading quests" />}

      {state && !state.quests.length && !err && (
        <ThemedEmptyState
          kind="generic"
          title="Your first quest awaits"
          body="Type a topic above and Raman will design a five-room adventure — mix of matching, ordering, classification, and challenge questions."
        />
      )}

      {state && inProgress.length > 0 && (
        <section className="space-y-3">
          <SectionHeader as="h2" title="Continue your adventure" />
          <ul className="grid gap-3 sm:grid-cols-2">
            {inProgress.map((a) => {
              const q = state.quests.find((qq) => qq.id === a.questId);
              if (!q) return null;
              return <QuestCard key={a.id} quest={q} attempt={a} />;
            })}
          </ul>
        </section>
      )}

      {state && state.quests.length > 0 && (
        <section className="space-y-3">
          <SectionHeader as="h2" title="Your quest library" />
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {state.quests.map((q) => {
              const attempt = state.attempts.find((a) => a.questId === q.id) ?? null;
              return <QuestCard key={q.id} quest={q} attempt={attempt} />;
            })}
          </ul>
        </section>
      )}

      {state && state.attempts.length > 0 && (
        <section className="space-y-3">
          <SectionHeader
            as="h2"
            title="Collections"
            subtitle="Meaningful milestones — not useless achievements."
          />
          <CollectionsGrid badges={deriveCollections(state.attempts)} />
        </section>
      )}
    </div>
  );
}

function QuestCard({ quest, attempt }: { quest: QuestDefinition; attempt: QuestAttempt | null }) {
  const rooms = quest.blueprint.rooms.length;
  const status = attempt?.status ?? "not_started";
  return (
    <li>
      <Link
        to="/quest/$id"
        params={{ id: quest.id }}
        className={cn(
          "flex h-full flex-col rounded-3xl border border-border bg-card p-5 hover:bg-accent/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors",
          MOTION.fast,
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-heading text-base font-semibold tracking-tight text-foreground line-clamp-2">
            {quest.title}
          </h3>
          <StatusChip status={status} />
        </div>
        {quest.subtitle && (
          <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{quest.subtitle}</p>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
          <span>{rooms} rooms</span>
          <span>·</span>
          <span>~{quest.estimatedMinutes} min</span>
          <span>·</span>
          <span className="capitalize">{quest.difficulty}</span>
        </div>
        <div className="mt-auto pt-4 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">
            {attempt?.status === "completed"
              ? `Medal · ${attempt.medal ?? "bronze"}`
              : attempt?.status === "in_progress"
                ? `Room ${attempt.currentRoomIndex + 1} of ${rooms}`
                : "Ready when you are"}
          </span>
          <span className="inline-flex items-center gap-1 text-primary text-xs font-semibold">
            <Play className="size-3.5" aria-hidden />
            {attempt?.status === "in_progress" ? "Resume" : "Play"}
          </span>
        </div>
      </Link>
    </li>
  );
}

function StatusChip({ status }: { status: string }) {
  const label = status === "completed" ? "Completed"
    : status === "in_progress" ? "In progress" : "New";
  const cls = status === "completed"
    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
    : status === "in_progress"
      ? "bg-primary/10 text-primary"
      : "bg-muted text-muted-foreground";
  return (
    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide", cls)}>
      {label}
    </span>
  );
}
