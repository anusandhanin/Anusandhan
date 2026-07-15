/**
 * Raman Quest — reflection journal.
 *
 * Deterministic, personal 3-sentence recap Raman writes at quest end.
 * Uses existing QuestSummary + RoomResults; no AI call required.
 */
import type { QuestDefinition, RoomResult } from "./types";
import type { QuestSummary } from "./scoring";

export type QuestJournal = {
  today: string;
  hesitation: string | null;
  tomorrow: string;
  estimatedRetentionPct: number;
};

export function writeQuestJournal(
  quest: QuestDefinition,
  results: RoomResult[],
  summary: QuestSummary,
): QuestJournal {
  const label = quest.chapter ?? quest.subject ?? "today's material";
  const acc = summary.accuracyPct;
  const perfectRooms = results.filter((r) => r.accuracyPct >= 99).length;

  const today = acc >= 85
    ? `Today you moved through ${label} with real confidence — ${perfectRooms} rooms flawless.`
    : acc >= 65
      ? `Today you built a solid grip on ${label}. The ideas are landing.`
      : `Today you made honest progress on ${label} — the foundations are forming.`;

  const hesitation = summary.weaknesses.length
    ? `You still hesitate around ${summary.weaknesses.slice(0, 2).join(" and ")}.`
    : null;

  const tomorrow = summary.weaknesses.length
    ? `Tomorrow we'll reinforce those through a short Recovery Quest.`
    : acc >= 90
      ? `Tomorrow we can push into harder applications.`
      : `Tomorrow a Memory Refresh will lock this in.`;

  const estimatedRetentionPct = Math.round(Math.max(50, Math.min(96, acc - 4 - summary.hintsUsed * 0.5)));

  return { today, hesitation, tomorrow, estimatedRetentionPct };
}
