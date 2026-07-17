/**
 * RC8 — React bridge.
 *
 * Two responsibilities:
 *   1. `RC8Provider` — mounts `installContextBroadcast()` exactly once
 *      per app lifetime (idempotent). Drop into AppShell.
 *   2. `useOrchestration()` — memoised hook that turns loose signals
 *      into the RC8 orchestration bundle. Surfaces call this instead
 *      of composing recommendation logic themselves.
 *
 * No new state, no new network calls, no re-renders on unrelated
 * events. The hook subscribes to `onRecommendationInvalidated` so it
 * naturally reflects cross-feature learning.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { installContextBroadcast, onRecommendationInvalidated } from "./context-broadcast";
import { orchestrate, type OrchestrateInput, type OrchestrationResult } from "./orchestrator";
import { logRC8 } from "./telemetry";

let installed = false;

export function RC8Provider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (installed) return;
    installed = true;
    installContextBroadcast();
    logRC8("provider.installed", {});
  }, []);
  return children as React.ReactElement;
}

/**
 * Returns the current orchestration bundle. Re-computes only when
 * `input` identity changes or when the invalidation bus fires for
 * this user.
 */
export function useOrchestration(input: OrchestrateInput): OrchestrationResult {
  const [tick, setTick] = useState(0);
  const userIdRef = useRef(input.signals.userId);
  userIdRef.current = input.signals.userId;

  useEffect(() => {
    return onRecommendationInvalidated((userId) => {
      if (userId === userIdRef.current) setTick((t) => t + 1);
    });
  }, []);

  return useMemo(() => {
    const result = orchestrate(input);
    logRC8("orchestrate", {
      userId: input.signals.userId,
      primaryReason: result.primary.reason,
      actions: result.actions.length,
      milestones: result.milestones.length,
      adaptations: result.mission?.adaptations ?? [],
    });
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, tick]);
}
