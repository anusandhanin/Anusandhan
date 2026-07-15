/**
 * Raman Quest — player shell.
 *
 * Owns the room progression state, the Raman coach rail, and calls the
 * engine server functions to persist each room's result. Kept intentionally
 * small: room UI comes from the ChallengeRenderer.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, Trophy, Sparkles } from "lucide-react";
import type { QuestAttempt, QuestDefinition, RoomResult } from "@/lib/quest/types";
import { finishAttempt, startAttempt, submitRoom } from "@/lib/quest/quest.functions";
import { ramanEncouragement, ramanFeedbackLine, ramanIntroLine, ramanStreakLine, ramanMistakeLine } from "@/lib/quest/coach";
import { nextCombo } from "@/lib/quest/scoring";
import { themeForSubject } from "@/lib/quest/themes";
import { ChallengeRenderer } from "./challenges/render";
import { QuestMap } from "./map/quest-map";
import { KnowledgeBar } from "./map/knowledge-bar";
import { LivingProgress } from "./map/living-progress";
import { LivingWorld } from "./world/living-world";
import { QuestIdentityCard } from "./dna/quest-identity-card";
import { ComboFlash } from "./mechanics/combo-flash";
import { QuestVictory } from "./victory/quest-victory";
import { SectionHeader, StatTile } from "@/components/system";
import { COPY } from "@/lib/microcopy";
import { MOTION } from "@/lib/motion-tokens";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PhaseState =
  | { kind: "playing" }
  | { kind: "coaching"; last: RoomResult }
  | { kind: "finishing" };

export function QuestPlayer({ quest, initialAttempt }: {
  quest: QuestDefinition;
  initialAttempt: QuestAttempt | null;
}) {
  const navigate = useNavigate();
  const start = useServerFn(startAttempt);
  const submit = useServerFn(submitRoom);
  const finish = useServerFn(finishAttempt);

  const [attempt, setAttempt] = useState<QuestAttempt | null>(initialAttempt);
  const [roomIndex, setRoomIndex] = useState(initialAttempt?.currentRoomIndex ?? 0);
  const [phase, setPhase] = useState<PhaseState>({ kind: "playing" });
  const [hintsUsed, setHintsUsed] = useState(0);
  const [combo, setCombo] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const bootstrapped = useRef(false);

  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;
    if (!attempt) {
      start({ data: { questId: quest.id } })
        .then((a) => { setAttempt(a); setRoomIndex(a.currentRoomIndex); })
        .catch((e) => setError(String(e?.message ?? e)));
    }
  }, [attempt, quest.id, start]);

  const rooms = quest.blueprint.rooms;
  const current = rooms[roomIndex];
  const totalRooms = rooms.length;
  const theme = themeForSubject(quest.subject);

  const handleHint = useCallback(() => setHintsUsed((n) => n + 1), []);

  const handleSubmit = useCallback(async (result: RoomResult) => {
    if (!attempt || !current) return;
    setCombo((c) => nextCombo(c, result));
    setPhase({ kind: "coaching", last: result });
    try {
      await submit({
        data: {
          attemptId: attempt.id,
          questId: quest.id,
          roomIndex,
          challengeKind: current.challenge.kind,
          result: { ...result, hintsUsed },
          nextRoomIndex: Math.min(totalRooms - 1, roomIndex + 1),
        },
      });
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
    }
  }, [attempt, current, quest.id, roomIndex, submit, hintsUsed, totalRooms]);

  const advance = useCallback(async () => {
    if (!attempt) return;
    setHintsUsed(0);
    const next = roomIndex + 1;
    if (next >= totalRooms) {
      setPhase({ kind: "finishing" });
      try {
        await finish({ data: { attemptId: attempt.id } });
        navigate({ to: "/quest/$id/report", params: { id: quest.id } });
      } catch (e) {
        setError(String((e as Error)?.message ?? e));
      }
      return;
    }
    setRoomIndex(next);
    setPhase({ kind: "playing" });
  }, [attempt, roomIndex, totalRooms, finish, navigate, quest.id]);

  if (error) {
    return (
      <div className="rounded-3xl border border-red-500/30 bg-red-500/5 p-6 text-sm text-foreground">
        <p className="font-semibold mb-1">Something interrupted your quest.</p>
        <p className="text-muted-foreground">{error}</p>
        <Button className="mt-3" size="sm" onClick={() => navigate({ to: "/quest" })}>
          Back to Quest Hub
        </Button>
      </div>
    );
  }

  if (!attempt || !current) {
    return <div className="text-sm text-muted-foreground">Preparing your adventure…</div>;
  }

  const roomsDone = roomIndex + (phase.kind === "coaching" ? 1 : 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionHeader
            as="h1"
            eyebrow={
              <span className="inline-flex items-center gap-1">
                <Sparkles className="size-3.5" aria-hidden /> {theme.world}
              </span>
            }
            title={quest.title}
            subtitle={quest.subtitle ?? undefined}
          />
          <ComboFlash combo={combo} />
        </div>

        <KnowledgeBar total={totalRooms} completed={roomsDone} />

        {phase.kind === "finishing" ? (
          <QuestVictory theme={theme} chapter={quest.chapter} />
        ) : (
          <section
            aria-live="polite"
            className={cn(
              "rounded-3xl border border-border bg-card p-6 sm:p-8 motion-safe:animate-in motion-safe:fade-in-0",
              MOTION.base,
            )}
          >
            <SectionHeader
              as="h2"
              eyebrow={`${COPY.terms.room} ${roomIndex + 1} of ${totalRooms} · ${current.role}`}
              title={current.title}
              subtitle={current.subtitle}
              className="mb-4"
            />
            {phase.kind === "playing" && (
              <ChallengeRenderer
                payload={current.challenge}
                onSubmit={handleSubmit}
                onHint={handleHint}
              />
            )}
            {phase.kind === "coaching" && (
              <CoachingCard
                last={phase.last}
                combo={combo}
                onNext={advance}
                isLast={roomIndex + 1 >= totalRooms}
              />
            )}
          </section>
        )}
      </div>

      <aside aria-label="Raman coaching rail" className="space-y-4">
        <div className="rounded-3xl border border-border bg-card p-5">
          <SectionHeader
            as="h3"
            eyebrow={COPY.terms.mentor}
            title={
              phase.kind === "coaching"
                ? (ramanStreakLine(combo) ?? (phase.last.accuracyPct >= 70 ? ramanFeedbackLine(phase.last) : ramanMistakeLine(phase.last.accuracyPct, phase.last.hintsUsed)))
                : ramanIntroLine(current)
            }
            className="mb-3"
          />
          <p className="text-sm text-muted-foreground">
            {phase.kind === "coaching"
              ? ramanFeedbackLine(phase.last)
              : ramanEncouragement(roomIndex, totalRooms)}
          </p>
        </div>
        <LivingWorld theme={theme} progress={totalRooms > 0 ? roomsDone / totalRooms : 0} />
        <LivingProgress theme={theme} total={totalRooms} completed={roomsDone} />
        <QuestMap rooms={rooms} currentIndex={roomIndex} theme={theme} />
        <QuestIdentityCard quest={quest} />
      </aside>
    </div>
  );
}

function CoachingCard({ last, combo, onNext, isLast }: {
  last: RoomResult; combo: number; onNext: () => void; isLast: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <StatTile label={COPY.terms.accuracy} value={`${Math.round(last.accuracyPct)}%`}
          tone={last.accuracyPct >= 75 ? "success" : last.accuracyPct >= 50 ? "primary" : "warning"} />
        <StatTile label="Hints" value={last.hintsUsed} tone={last.hintsUsed === 0 ? "success" : "default"} />
        <StatTile label="Combo" value={`×${combo}`} tone={combo >= 3 ? "primary" : "default"} />
      </div>
      <div className="flex justify-end">
        <Button onClick={onNext} aria-label={isLast ? "See mastery report" : "Continue to next room"}>
          {isLast ? <><Trophy className="size-4 mr-1" aria-hidden /> See Mission Success</> :
            <>Next room <ArrowRight className="size-4 ml-1" aria-hidden /></>}
        </Button>
      </div>
    </div>
  );
}
