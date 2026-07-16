/**
 * RamanDashboard — the student's study desk.
 *
 * One page, one purpose. One primary action ("Continue Learning"),
 * one dominant progress bar (today's goal). Everything else is
 * secondary and quietly informative. Same visual language as Home:
 * neutral cards, calm typography, no gradients or feature marketing.
 *
 * Sections (top → bottom):
 *   1. Hero            — greeting + today's goal + primary CTA
 *   2. Mission         — clean checklist
 *   3. Continue + Exam — two small cards side by side
 *   4. Suggested       — one revision nudge (renders only if warranted)
 *   5. Reflection      — five compact numbers
 *   6. Activity        — max four recent items
 *   7. Stats           — five mini tiles
 *
 * Every widget is isolated in an error boundary so one failure never
 * takes down the desk.
 */
import { HeroCard } from "./hero-card";
import { MissionChecklist } from "./mission-checklist";
import { ContinueCard } from "./continue-card";
import { ExamCard } from "./exam-card";
import { SuggestedRevision } from "./suggested-revision";
import { DailyReflection } from "./daily-reflection";
import { RecentActivity } from "./recent-activity";
import { StatsMini } from "./stats-mini";
import { WidgetFrame } from "./widget-frame";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";

export function RamanDashboard() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* 1 — Hero */}
      <SectionErrorBoundary label="Today's goal">
        <HeroCard />
      </SectionErrorBoundary>

      {/* 2 — Today's mission */}
      <WidgetFrame label="Today's mission" title="Today's mission">
        <MissionChecklist />
      </WidgetFrame>

      {/* 3 — Continue + Current exam */}
      <div className="grid gap-3 sm:grid-cols-2">
        <SectionErrorBoundary label="Continue learning"><ContinueCard /></SectionErrorBoundary>
        <SectionErrorBoundary label="Current exam"><ExamCard /></SectionErrorBoundary>
      </div>

      {/* 4 — One suggested revision (self-hides when not warranted) */}
      <SectionErrorBoundary label="Suggested revision"><SuggestedRevision /></SectionErrorBoundary>

      {/* 5 — Daily reflection */}
      <WidgetFrame label="Today's reflection" title="Today's reflection">
        <DailyReflection />
      </WidgetFrame>

      {/* 6 — Recent activity */}
      <WidgetFrame label="Recent activity" title="Recent activity">
        <RecentActivity />
      </WidgetFrame>

      {/* 7 — Stats */}
      <WidgetFrame label="Statistics" title="Statistics">
        <StatsMini />
      </WidgetFrame>
    </div>
  );
}
