import { useMemo } from "react";
import { readReaderMemory } from "@/lib/reader-ai/reader-memory";
import type { ReadingStats } from "@/components/reader/intelligence/use-reading-tracker";
import type { WorkspaceMode } from "./use-workspace-mode";

export type AdaptiveRecommendation = {
  id: string;
  headline: string;
  actionLabel: string;
  run: () => void;
} | null;

type Args = {
  userId: string;
  mode: WorkspaceMode;
  stats: ReadingStats;
  handlers: {
    quiz: () => void;
    flashcards: () => void;
    revise: () => void;
    askRaman: () => void;
  };
};

/**
 * Phase E — WorkspaceRecommendationService.
 * Surfaces exactly ONE primary next-best action derived from the same
 * signals the mode resolver uses (reader memory + reading stats).
 */
export function useAdaptiveRecommendation({ userId, mode, stats, handlers }: Args): AdaptiveRecommendation {
  return useMemo<AdaptiveRecommendation>(() => {
    if (!userId) return null;
    const mem = readReaderMemory(userId);
    const weak = Object.values(mem.concepts ?? {}).filter((c) => c.struggled);

    if (mode === "deep") {
      return {
        id: "raman-clarify",
        headline: "Ask Raman to clarify this section — it's tripped you up.",
        actionLabel: "Ask Raman",
        run: handlers.askRaman,
      };
    }
    if (mode === "revision" || weak.length >= 3) {
      return {
        id: "revise-weak",
        headline: `Review ${weak.length || "your weak"} concept${weak.length === 1 ? "" : "s"} before moving on.`,
        actionLabel: "Revise now",
        run: handlers.revise,
      };
    }
    if (mode === "practice" || stats.maxScrollPct >= 0.9) {
      return {
        id: "attempt-pyqs",
        headline: "Attempt 5 PYQs before moving on.",
        actionLabel: "Start quiz",
        run: handlers.quiz,
      };
    }
    if (stats.maxScrollPct >= 0.5) {
      return {
        id: "generate-cards",
        headline: "Generate flashcards for this topic to lock it in.",
        actionLabel: "Flashcards",
        run: handlers.flashcards,
      };
    }
    return null;
  }, [userId, mode, stats.maxScrollPct, handlers]);
}
