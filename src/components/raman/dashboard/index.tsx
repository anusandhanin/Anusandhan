/**
 * RamanDashboard — the student's study desk.
 *
 * One page, one purpose. One primary action ("Continue Learning"),
 * one dominant progress bar (today's goal). Everything else is
 * secondary and quietly informative.
 *
 * Sections (top → bottom, priorities shift by time of day):
 *   1. Hero               — greeting + today's goal + primary CTA
 *   2. Weekly momentum    — 7 subtle dots
 *   3. Mission            — clean checklist
 *   4. Continue + Exam    — two small cards (Exam self-hides if none)
 *   5. Suggested revision — one nudge (self-hides when not warranted)
 *   6. Reflection         — five compact numbers
 *   7. Recent activity    — max four rows (self-hides when empty)
 *   8. Stats              — five mini tiles
 *
 * Every widget is isolated in an error boundary so one failure never
 * takes down the desk.
 */
import { useMemo } from "react";
import { HeroCard } from "./hero-card";
import { WeeklyMomentum } from "./weekly-momentum";
import { MissionChecklist } from "./mission-checklist";
import { ContinueCard } from "./continue-card";
import { ExamCard } from "./exam-card";
import { SuggestedRevision } from "./suggested-revision";
import { DailyReflection } from "./daily-reflection";
import { RecentActivity } from "./recent-activity";
import { StatsMini } from "./stats-mini";
import { WidgetFrame } from "./widget-frame";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";

type Slot =
  | "mission" | "continue-exam" | "suggested" | "reflection" | "activity" | "stats";

/** Time-of-day reorders which secondary section leads. Layout stays identical. */
function orderForNow(): Slot[] {
  const h = new Date().getHours();
  // Morning (5–11): plan first → mission, continue/exam
  // Afternoon (12–16): current study → continue/exam, mission
  // Evening (17–21): revision → suggested, mission
  // Night (22–4): reflection → reflection first
  if (h >= 5 && h < 12)  return ["mission", "continue-exam", "suggested", "reflection", "activity", "stats"];
  if (h >= 12 && h < 17) return ["continue-exam", "mission", "suggested", "reflection", "activity", "stats"];
  if (h >= 17 && h < 22) return ["suggested", "mission", "continue-exam", "reflection", "activity", "stats"];
  return ["reflection", "continue-exam", "mission", "suggested", "activity", "stats"];
}

export function RamanDashboard() {
  const order = useMemo(orderForNow, []);

  const slots: Record<Slot, React.ReactNode> = {
    "mission": (
      <WidgetFrame key="mission" label="Today's mission" title="Today's mission">
        <MissionChecklist />
      </WidgetFrame>
    ),
    "continue-exam": (
      <div key="continue-exam" className="grid gap-3 sm:grid-cols-2">
        <SectionErrorBoundary label="Continue learning"><ContinueCard /></SectionErrorBoundary>
        <SectionErrorBoundary label="Current exam"><ExamCard /></SectionErrorBoundary>
      </div>
    ),
    "suggested": (
      <SectionErrorBoundary key="suggested" label="Suggested revision"><SuggestedRevision /></SectionErrorBoundary>
    ),
    "reflection": (
      <WidgetFrame key="reflection" label="Today's reflection" title="Today's reflection">
        <DailyReflection />
      </WidgetFrame>
    ),
    "activity": (
      <SectionErrorBoundary key="activity" label="Recent activity">
        <RecentActivity />
      </SectionErrorBoundary>
    ),
    "stats": (
      <WidgetFrame key="stats" label="Statistics" title="Statistics">
        <StatsMini />
      </WidgetFrame>
    ),
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <SectionErrorBoundary label="Today's goal">
        <HeroCard />
      </SectionErrorBoundary>

      <SectionErrorBoundary label="This week">
        <WeeklyMomentum />
      </SectionErrorBoundary>

      {order.map((s) => slots[s])}
    </div>
  );
}
