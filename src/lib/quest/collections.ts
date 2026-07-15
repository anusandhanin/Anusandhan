/**
 * Raman Quest — collections.
 *
 * Derives meaningful learning badges from existing QuestAttempt rows.
 * Pure functions — no new schema, no persistence.
 */
import type { QuestAttempt } from "./types";

export type CollectionBadge = {
  id: string;
  label: string;
  emoji: string;
  earned: boolean;
  progress: string;
};

export function deriveCollections(attempts: QuestAttempt[]): CollectionBadge[] {
  const completed = attempts.filter((a) => a.status === "completed");
  const perfectRuns = completed.filter((a) => (a.accuracyPct ?? 0) >= 99 && a.hintsUsed === 0).length;
  const noHint = completed.filter((a) => a.hintsUsed === 0).length;
  const accuracyKing = completed.filter((a) => (a.accuracyPct ?? 0) >= 95).length;
  const speedMaster = completed.filter((a) => (a.avgTimeMs ?? Infinity) < 30_000).length;
  const revisionHero = completed.length; // proxy — total quests completed

  return [
    b("perfect", "Perfect Run", "🏅", perfectRuns >= 1, `${perfectRuns} earned`),
    b("speed", "Speed Master", "⚡", speedMaster >= 3, `${speedMaster} / 3`),
    b("nohint", "No Hint", "🧠", noHint >= 3, `${noHint} / 3`),
    b("accuracy", "Accuracy King", "🎯", accuracyKing >= 5, `${accuracyKing} / 5`),
    b("revision", "Revision Hero", "📚", revisionHero >= 10, `${revisionHero} / 10`),
  ];
}

function b(id: string, label: string, emoji: string, earned: boolean, progress: string): CollectionBadge {
  return { id, label, emoji, earned, progress };
}
