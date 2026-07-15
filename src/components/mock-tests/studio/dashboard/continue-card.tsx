import { Activity } from "lucide-react";
import { ResumeCard } from "@/components/mock-tests/teacher-views";
import type { MockDashboardMetrics } from "./metrics";
import { ThemedEmptyState } from "@/components/system";

export function ContinueCard({
  metrics,
  onContinue,
}: {
  metrics: MockDashboardMetrics;
  onContinue: () => void;
}) {
  const { continueAttempt, continueTest } = metrics;
  return (
    <div className="p-6 rounded-3xl bg-card border border-border">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading text-base font-semibold tracking-tight">
          Continue where you left off
        </h3>
        <Activity className="size-4 text-muted-foreground" aria-hidden />
      </div>
      {continueAttempt && continueTest ? (
        <ResumeCard test={continueTest} attempt={continueAttempt} onContinue={onContinue} />
      ) : (
        <ThemedEmptyState
          kind="mocks"
          title="Nothing in progress"
          body="Start a mock and you'll be able to pick it up right here."
        />
      )}
    </div>
  );
}
