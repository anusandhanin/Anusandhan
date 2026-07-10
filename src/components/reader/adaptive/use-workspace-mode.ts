import { useEffect, useMemo, useState } from "react";
import { readReaderMemory } from "@/lib/reader-ai/reader-memory";
import type { ReadingStats } from "@/components/reader/intelligence/use-reading-tracker";

export type WorkspaceMode = "reading" | "practice" | "revision" | "deep";

export type WorkspaceContext = {
  userId: string;
  noteId: string;
  stats: ReadingStats;
  /** Manual override from the user; wins when set. */
  override?: WorkspaceMode | null;
};

export type WorkspaceModeResolution = {
  mode: WorkspaceMode;
  reason: string;
  weakCount: number;
  dueRevision: boolean;
  finished: boolean;
  confusionLoop: boolean;
};

/**
 * Phase E — WorkspaceModeResolver.
 * Pure derivation from existing signals (reader memory + reading stats).
 * No new engine. Recomputes at most once per second.
 */
export function useWorkspaceMode(ctx: WorkspaceContext): WorkspaceModeResolution {
  const { userId, noteId, stats, override } = ctx;
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const i = window.setInterval(() => setTick((t) => (t + 1) % 1_000_000), 15_000);
    return () => window.clearInterval(i);
  }, []);

  return useMemo<WorkspaceModeResolution>(() => {
    void tick; // recompute on tick
    const mem = userId ? readReaderMemory(userId) : { concepts: {}, misconceptions: [] as string[] };
    const concepts = Object.values(mem.concepts ?? {});
    const weakCount = concepts.filter((c) => c.struggled).length;
    const confusionLoop = (mem.misconceptions ?? []).length >= 2 || weakCount >= 4;
    const finished = stats.maxScrollPct >= 0.9;

    // Naive revision-due signal: any concept seen > 20h ago with mastery below "solid".
    const now = Date.now();
    const dueRevision = concepts.some(
      (c) => now - c.lastSeen > 20 * 3600_000 && c.mastery !== "mastered",
    );

    if (override) {
      return { mode: override, reason: "Manual override", weakCount, dueRevision, finished, confusionLoop };
    }
    if (confusionLoop) {
      return { mode: "deep", reason: "Raman detected repeated confusion", weakCount, dueRevision, finished, confusionLoop };
    }
    if (dueRevision && stats.secondsRead < 30) {
      return { mode: "revision", reason: "Revision is due", weakCount, dueRevision, finished, confusionLoop };
    }
    if (finished) {
      return { mode: "practice", reason: "You finished this note", weakCount, dueRevision, finished, confusionLoop };
    }
    return { mode: "reading", reason: "Actively reading", weakCount, dueRevision, finished, confusionLoop };
  }, [userId, noteId, stats.maxScrollPct, stats.secondsRead, override, tick]);
}
