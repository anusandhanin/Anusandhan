// Mock Test Studio — Premium Dashboard composer.
// Hero unchanged; all below-hero sections rebuilt as a proactive
// learning surface: intelligence strip, continue, today's mission,
// recommendations, performance, readiness, subject / question-type
// mastery, timeline, achievements, recent tests, library preview,
// and a floating context-aware Raman widget.

import { useMemo } from "react";
import { toast } from "sonner";
import { useSelectedExam, useExamProfile } from "@/lib/exam-context";
import type { MockTest, MockAttempt } from "@/lib/mock-tests";
import { useMockDashboardMetrics } from "./metrics";
import { HeroPanel } from "./hero-panel";
import {
  IntelligenceStrip,
  ContinueMockPremium,
  TodaysMission,
  RecommendedTests,
  PerformanceSnapshot,
  ReadinessPremium,
  SubjectMastery,
  QuestionTypeMastery,
  MockTimeline,
  Achievements,
  RecentTestsCards,
  MockLibraryPreview,
  FloatingRaman,
} from "./premium-sections";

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

  const { exam } = useSelectedExam();
  const examName = exam?.short_name || exam?.name || null;
  const profile = useExamProfile();
  const daysToExam = profile.data?.prefs.days_remaining ?? null;

  // Weekly accuracy delta (this 7d vs prior 7d)
  const weeklyImprovement = useMemo(() => {
    const now = Date.now(); const w = 7 * 86_400_000;
    const sub = metrics.submittedAttempts;
    const a = sub.filter((x) => (x.submittedAt || x.startedAt) >= now - w);
    const b = sub.filter((x) => (x.submittedAt || x.startedAt) < now - w && (x.submittedAt || x.startedAt) >= now - 2 * w);
    const avg = (xs: MockAttempt[]) => xs.length ? xs.reduce((s, x) => s + (x.accuracy || 0), 0) / xs.length : 0;
    return Math.round(avg(a) - avg(b));
  }, [metrics.submittedAttempts]);

  return (
    <div className="space-y-8 md:space-y-10">

      {/* 1 · Hero (unchanged look, minor label polish) */}
      <HeroPanel
        examName={examName}
        metrics={metrics}
        onCreate={props.onCreate}
        onAdvanced={props.onCreate}
        onPyq={props.onPyq}
        onLibrary={props.onLibrary}
        onContinue={props.onContinue}
        onAnalytics={props.onAnalytics}
      />

      {/* 2 · Intelligence strip */}
      <IntelligenceStrip
        metrics={metrics}
        daysToExam={daysToExam}
        weeklyImprovement={weeklyImprovement}
      />

      {/* 3 · Continue mock (premium) + 6 · Readiness */}
      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <ContinueMockPremium
          metrics={metrics}
          onContinue={props.onContinue}
          onQuickReview={() => {
            const last = metrics.recentAttempts[0];
            if (last) props.onReview(last);
            else props.onLibrary();
          }}
          onCreate={props.onCreate}
        />
        <ReadinessPremium metrics={metrics} weeklyImprovement={weeklyImprovement} />
      </div>

      {/* 4 · Today's mission */}
      <TodaysMission metrics={metrics} onCreate={props.onCreate} onContinue={props.onContinue} />

      {/* 5 · Recommended tests */}
      <RecommendedTests metrics={metrics} onCreate={props.onCreate} onPyq={props.onPyq} />

      {/* 6 · Performance snapshot */}
      <PerformanceSnapshot metrics={metrics} />

      {/* 7 · Subject + Question type mastery */}
      <div className="grid gap-4 lg:grid-cols-2">
        <SubjectMastery metrics={metrics} onOpen={props.onAnalytics ?? props.onLibrary} />
        <QuestionTypeMastery metrics={metrics} />
      </div>

      {/* 8 · Timeline + Achievements */}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <MockTimeline metrics={metrics} daysToExam={daysToExam} />
        <Achievements metrics={metrics} />
      </div>

      {/* 9 · Recent tests */}
      <RecentTestsCards
        metrics={metrics}
        onReview={props.onReview}
        onRetry={(t) => props.onOpen(t)}
      />

      {/* 10 · Library preview */}
      <MockLibraryPreview metrics={metrics} onLibrary={props.onLibrary} />

      {/* Floating Raman widget */}
      <FloatingRaman
        metrics={metrics}
        onOpen={(prompt) => {
          toast.message("Raman is listening", { description: prompt });
          // Route into Ask Raman with the seeded prompt if available on the app shell.
          try { window.location.assign(`/ask-raman?q=${encodeURIComponent(prompt)}`); } catch { /* no-op */ }
        }}
      />
    </div>
  );
}
