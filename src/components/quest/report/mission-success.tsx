/**
 * Raman Quest — Mission Success end report.
 *
 * Readable in 15 seconds. Stars, essentials, weak concepts as chips,
 * and one clear next recommendation with replay-intelligence CTAs.
 */
import { Link, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Star, ArrowRight, RotateCcw, Trophy } from "lucide-react";
import { SectionHeader, StatTile, TimelineItem } from "@/components/system";
import { Button } from "@/components/ui/button";
import { computeQuestSummary, isPerfectRun } from "@/lib/quest/scoring";
import { REPLAY_MODES, type ReplayMode } from "@/lib/quest/replay";
import { generateQuest } from "@/lib/quest/quest.functions";
import { themeForSubject } from "@/lib/quest/themes";
import { RamanJournal } from "./raman-journal";
import { COPY } from "@/lib/microcopy";
import type { QuestAttempt, QuestDefinition, QuestMedal, RoomResult } from "@/lib/quest/types";
import { cn } from "@/lib/utils";

const MEDAL_STARS: Record<QuestMedal, number> = {
  bronze: 2, silver: 3, gold: 4, diamond: 4, master: 5, legend: 5,
};

type Props = {
  quest: QuestDefinition;
  attempt: QuestAttempt | null;
  roomResults: RoomResult[];
};

export function MissionSuccess({ quest, attempt, roomResults }: Props) {
  const summary = computeQuestSummary(roomResults);
  const perfect = isPerfectRun(roomResults);
  const stars = MEDAL_STARS[summary.medal];
  const theme = themeForSubject(quest.subject);
  const Icon = theme.icon;
  const router = useRouter();
  const generate = useServerFn(generateQuest);
  const [replaying, setReplaying] = useState<ReplayMode | null>(null);

  const handleReplay = async (mode: ReplayMode) => {
    setReplaying(mode);
    try {
      const q = await generate({
        data: {
          sourceKind: "manual",
          sourceLabel: `${quest.title} · ${mode}`,
          exam: quest.exam,
          subject: quest.subject,
          chapter: quest.chapter,
          difficulty: mode === "hard" ? "intense" : mode === "refresh" ? "gentle" : "balanced",
          conceptHints: mode === "weak" ? summary.weaknesses : quest.conceptKeys,
        },
      });
      router.navigate({ to: "/quest/$id", params: { id: q.id } });
    } finally {
      setReplaying(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <SectionHeader
        as="h1"
        eyebrow={<span className="inline-flex items-center gap-1"><Trophy className="size-3.5" aria-hidden /> Mission Success</span>}
        title={quest.title}
        subtitle={attempt?.status === "completed" ? "Quest complete." : "Live summary."}
      />

      <section className={cn("rounded-3xl border border-border bg-card p-6 text-center space-y-3", theme.backdropClass)}>
        <div className={cn("mx-auto grid size-12 place-items-center rounded-full bg-primary/10", theme.accentClass)}>
          <Icon className="size-6" aria-hidden />
        </div>
        <div className="flex justify-center gap-1" aria-label={`${stars} out of 5 stars`}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className={cn("size-5", i < stars ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30")} aria-hidden />
          ))}
        </div>
        <p className="text-sm text-muted-foreground">+{summary.xpEarned} {COPY.terms.xp} · {summary.medal.toUpperCase()}</p>
        {perfect && (
          <p className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
            🏅 Perfect Run
          </p>
        )}
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatTile label="Rooms cleared" value={roomResults.length} tone="primary" />
        <StatTile label="Perfect rooms" value={roomResults.filter((r) => r.accuracyPct >= 99).length} tone="success" />
        <StatTile label={COPY.terms.accuracy} value={`${summary.accuracyPct}%`}
          tone={summary.accuracyPct >= 75 ? "success" : summary.accuracyPct >= 50 ? "primary" : "warning"} />
        <StatTile label="Est. retention" value={`${Math.round(Math.max(50, summary.accuracyPct - 5))}%`} />
      </div>
      <RamanJournal quest={quest} results={roomResults} summary={summary} />


      {summary.weaknesses.length > 0 && (
        <section className="rounded-3xl border border-amber-500/30 bg-amber-500/5 p-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-700 dark:text-amber-400 mb-2">
            Weak concepts
          </p>
          <div className="flex flex-wrap gap-2">
            {summary.weaknesses.map((w) => (
              <span key={w} className="rounded-full border border-amber-500/40 bg-background px-2.5 py-0.5 text-xs text-foreground">
                {w}
              </span>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-border bg-card p-6">
        <SectionHeader as="h2" title="Per-room breakdown" className="mb-3" />
        <ol className="space-y-1">
          {quest.blueprint.rooms.map((room, i) => {
            const r = roomResults[i];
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

      <section className="rounded-3xl border border-border bg-card p-6">
        <SectionHeader as="h2" title="Replay with purpose" subtitle="One quest, five ways to sharpen." className="mb-4" />
        <div className="grid gap-2 sm:grid-cols-2">
          {REPLAY_MODES.map((m) => (
            <Button
              key={m.mode}
              variant="outline"
              className="justify-start h-auto py-3"
              onClick={() => handleReplay(m.mode)}
              disabled={replaying !== null}
              aria-label={m.label}
            >
              <div className="text-left">
                <p className="text-sm font-semibold">{replaying === m.mode ? "Preparing…" : m.label}</p>
                <p className="text-[11px] text-muted-foreground">{m.blurb}</p>
              </div>
            </Button>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap justify-end gap-2">
        <Button asChild variant="outline">
          <Link to="/quest/$id" params={{ id: quest.id }}>
            <RotateCcw className="size-4 mr-1" aria-hidden /> Replay this quest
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
