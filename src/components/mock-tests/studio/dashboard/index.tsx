// Mock Test Studio — Premium Dashboard composer (Phase 1).
// Thin orchestration layer. All slots consume the shared metrics view-model.

import { useSelectedExam } from "@/lib/exam-context";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import { useMockDashboardMetrics, type MockRecommendation } from "./metrics";
import { HeroPanel } from "./hero-panel";
import { ReadinessCard } from "./readiness-card";
import { StatStrip } from "./stat-strip";
import { ContinueCard } from "./continue-card";
import { RecommendationsRail } from "./recommendations-rail";
import { RecentAttemptsTimeline } from "./recent-attempts-timeline";

export type StudioDashboardProps = {
  tests: MockTest[];
  attempts: MockAttempt[];
  continueId: string | null;
  onCreate: () => void;
  onPyq: () => void;
  onLibrary: () => void;
  onAnalytics?: () => void;
  onContinue: () => void;
  onOpen: (t: MockTest) => void;
  onReview: (a: MockAttempt) => void;
};

export function StudioDashboard(props: StudioDashboardProps) {
  const metrics = useMockDashboardMetrics({
    tests: props.tests,
    attempts: props.attempts,
    continueId: props.continueId,
  });

  // Best-effort exam name; ignored gracefully when the studio is opened outside a Hub session.
  const { exam } = useSelectedExam();
  const examName = exam?.short_name || exam?.name || null;

  const handleRecommendation = (rec: MockRecommendation) => {
    switch (rec.action) {
      case "continue": return props.onContinue();
      case "create":   return props.onCreate();
      case "pyq":      return props.onPyq();
      case "library":  return props.onLibrary();
    }
  };

  return (
    <div className="space-y-6">
      <HeroPanel
        examName={examName}
        metrics={metrics}
        onCreate={props.onCreate}
        onPyq={props.onPyq}
        onLibrary={props.onLibrary}
        onContinue={props.onContinue}
        onAnalytics={props.onAnalytics}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <ContinueCard metrics={metrics} onContinue={props.onContinue} />
        <ReadinessCard metrics={metrics} />
      </div>

      <StatStrip metrics={metrics} />

      <RecommendationsRail metrics={metrics} onAction={handleRecommendation} />

      <RecentAttemptsTimeline
        metrics={metrics}
        onReview={props.onReview}
        onOpen={props.onOpen}
        onLibrary={props.onLibrary}
      />
    </div>
  );
}
