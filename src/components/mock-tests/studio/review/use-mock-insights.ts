// Memoised hook that turns the shared analytics view-model into a
// deterministic MockInsight. Every consumer (AI Review, Raman, Home,
// Study Planner) should read insights through this hook.

import { useMemo } from "react";
import { useMockAnalytics } from "../analytics/use-mock-analytics";
import { buildMockInsight, type MockInsight } from "./insight-engine";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";

export function useMockInsights(input: {
  tests: MockTest[];
  attempts: MockAttempt[];
  continueId: string | null;
  upcomingExamInDays?: number | null;
}): { insight: MockInsight; vmSignature: string } {
  const vm = useMockAnalytics(input);
  const insight = useMemo(() => buildMockInsight(vm), [vm]);
  // Signature is a cheap key AI Review can watch to decide when to refresh.
  const vmSignature = useMemo(
    () => `${vm.submittedAttempts.length}:${Math.round(vm.readiness)}:${Math.round(vm.overallAccuracy)}`,
    [vm.submittedAttempts.length, vm.readiness, vm.overallAccuracy],
  );
  return { insight, vmSignature };
}
