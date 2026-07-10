// React hook wrapper — memoises the analytics view-model.
import { useMemo } from "react";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import {
  buildMockAnalyticsViewModel,
  type MockAnalyticsViewModel,
} from "./analytics-view-model";

export function useMockAnalytics(input: {
  tests: MockTest[];
  attempts: MockAttempt[];
  continueId: string | null;
  upcomingExamInDays?: number | null;
}): MockAnalyticsViewModel {
  return useMemo(
    () => buildMockAnalyticsViewModel(input),
    [input.tests, input.attempts, input.continueId, input.upcomingExamInDays],
  );
}
