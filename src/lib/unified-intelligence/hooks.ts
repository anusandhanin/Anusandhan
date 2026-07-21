/**
 * React hooks — memoised derivations. All pure; re-derive only when
 * inputs change or a cross-feature invalidation fires for the user.
 */
import { useEffect, useMemo, useState } from "react";
import { onIntelligenceInvalidated } from "./cross-sync";
import { buildDailyCoach } from "./daily-coach";
import { computeLearningHealth } from "./health-score";
import { buildStudyJourney } from "./journey";
import { nextBestAction, nextBestActions } from "./next-best";
import { buildSmartNotifications } from "./notifications";
import { buildWeeklyReflection } from "./reflection";
import { mergeTimeline } from "./timeline";
import type {
  DailyCoachCard, IntelligenceInputs, LearningHealthScore,
  SmartNotification, StudyJourney, UnifiedTimelineEntry, WeeklyReflection,
} from "./types";
import type { OrchestrationSignals, RankedAction } from "@/lib/rc8";
import type { UnifiedMastery, TimelineEntry as RC6TimelineEntry } from "@/lib/rc6";
import type { TimelineEntry as UTLEntry } from "@/lib/learning-timeline";

/** Bump on cross-feature invalidation for this user. */
function useInvalidationTick(userId: string): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    return onIntelligenceInvalidated((uid) => { if (uid === userId) setTick((t) => t + 1); });
  }, [userId]);
  return tick;
}

export function useLearningHealth(inputs: IntelligenceInputs): LearningHealthScore {
  const tick = useInvalidationTick(inputs.ctx.userId);
  return useMemo(() => computeLearningHealth(inputs), [inputs, tick]);
}

export function useDailyCoach(inputs: IntelligenceInputs, signals: OrchestrationSignals): DailyCoachCard {
  const tick = useInvalidationTick(inputs.ctx.userId);
  return useMemo(() => buildDailyCoach(inputs, signals), [inputs, signals, tick]);
}

export function useNextBestAction(signals: OrchestrationSignals): RankedAction {
  const tick = useInvalidationTick(signals.userId);
  return useMemo(() => nextBestAction(signals), [signals, tick]);
}

export function useNextBestActions(signals: OrchestrationSignals, limit = 3): RankedAction[] {
  const tick = useInvalidationTick(signals.userId);
  return useMemo(() => nextBestActions(signals, limit), [signals, limit, tick]);
}

export function useSmartNotifications(inputs: IntelligenceInputs): SmartNotification[] {
  const tick = useInvalidationTick(inputs.ctx.userId);
  return useMemo(() => buildSmartNotifications(inputs), [inputs, tick]);
}

export function useStudyJourney(
  userId: string, masteries: UnifiedMastery[], titles?: Record<string, string>,
): StudyJourney {
  const tick = useInvalidationTick(userId);
  return useMemo(() => buildStudyJourney(masteries, titles), [masteries, titles, tick]);
}

export function useUnifiedTimeline(
  userId: string,
  entries: Array<RC6TimelineEntry | UTLEntry>,
  limit = 50,
): UnifiedTimelineEntry[] {
  const tick = useInvalidationTick(userId);
  return useMemo(() => mergeTimeline(entries, limit), [entries, limit, tick]);
}

export function useWeeklyReflection(
  userId: string,
  input: Parameters<typeof buildWeeklyReflection>[0],
): WeeklyReflection {
  const tick = useInvalidationTick(userId);
  return useMemo(() => buildWeeklyReflection(input), [input, tick]);
}
