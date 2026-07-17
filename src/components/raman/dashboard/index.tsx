/**
 * RamanDashboard — the reference implementation of Visual Language RC1.
 *
 * Rebuilt on shared canvas primitives so it visually reads as the next
 * chapter of the Home page. No shadcn Card, no hand-rolled borders,
 * no page-specific chrome. Structure and reading order preserved from
 * RC5: Hero · Mission · Companion · Today · This week · Recent · Statistics.
 */
import { PageCanvas, Section } from "@/components/canvas";
import { HeroCard } from "./hero-card";
import { WeeklyMomentum } from "./weekly-momentum";
import { MissionChecklist } from "./mission-checklist";
import { CompanionSurface } from "./companion-surface";
import { DailyReflection } from "./daily-reflection";
import { RecentActivity } from "./recent-activity";
import { StatsMini } from "./stats-mini";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";

export function RamanDashboard() {
  return (
    <PageCanvas>
      <div className="space-y-12 sm:space-y-16">
        <SectionErrorBoundary label="Today's goal">
          <HeroCard />
        </SectionErrorBoundary>

        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
          <SectionErrorBoundary label="Mission">
            <Section eyebrow="Mission"><MissionChecklist /></Section>
          </SectionErrorBoundary>
          <SectionErrorBoundary label="Companion">
            <Section eyebrow="Companion"><CompanionSurface /></Section>
          </SectionErrorBoundary>
        </div>

        <SectionErrorBoundary label="Today">
          <Section eyebrow="Today"><DailyReflection /></Section>
        </SectionErrorBoundary>

        <SectionErrorBoundary label="This week">
          <Section eyebrow="This week"><WeeklyMomentum /></Section>
        </SectionErrorBoundary>

        <SectionErrorBoundary label="Recent">
          <Section eyebrow="Recent"><RecentActivity /></Section>
        </SectionErrorBoundary>

        <SectionErrorBoundary label="Statistics">
          <Section eyebrow="Statistics"><StatsMini /></Section>
        </SectionErrorBoundary>
      </div>
    </PageCanvas>
  );
}
