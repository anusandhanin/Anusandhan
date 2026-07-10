// Phase 6 — AI Review Panel.
// Consumes only the structured MockInsight (no raw attempts, no recomputed
// statistics). The optional coaching narrative can be produced by any AI
// call site that supplies a string; when absent, deterministic copy from
// the insight engine is rendered instead.

import { useMockInsights } from "./use-mock-insights";
import { ReviewSummary } from "./review-summary";
import {
  StrengthsCard,
  WeaknessesCard,
  MistakeBreakdownCard,
  TimeCard,
  RevisionPlanCard,
} from "./recommendation-cards";
import { NextActions } from "./next-actions";
import type { RecommendedAction } from "./insight-engine";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";

export type AIReviewPanelProps = {
  tests: MockTest[];
  attempts: MockAttempt[];
  continueId: string | null;
  narrative?: string | null;
  onAction?: (action: RecommendedAction) => void;
  onPracticeTopic?: (topic: string) => void;
};

export function AIReviewPanel({
  tests, attempts, continueId, narrative, onAction, onPracticeTopic,
}: AIReviewPanelProps) {
  const { insight } = useMockInsights({ tests, attempts, continueId });

  if (!insight.hasData) {
    return (
      <section className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        Submit a mock to unlock AI review.
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <ReviewSummary insight={insight} narrative={narrative} />
      <div className="grid gap-4 lg:grid-cols-2">
        <StrengthsCard insight={insight} />
        <WeaknessesCard insight={insight} onPractice={onPracticeTopic} />
        <MistakeBreakdownCard insight={insight} />
        <TimeCard insight={insight} />
      </div>
      <RevisionPlanCard insight={insight} />
      <NextActions insight={insight} onAction={onAction} />
    </div>
  );
}
