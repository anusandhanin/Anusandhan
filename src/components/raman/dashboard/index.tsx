/**
 * RamanDashboard — one continuous study workspace.
 *
 * Not a grid of cards. A single flowing surface where sections are
 * separated by whitespace and quiet labels, not borders. Every major
 * surface is fully clickable; nested cards are eliminated; spacing
 * follows an 8/16/24px scale.
 *
 * Reading order (mobile: linear · desktop: 2-column below the hero):
 *   1. Hero          — mission, progress, remaining, Continue
 *   2. This week     — 7 quiet dots
 *   3. Mission       + Companion  (side by side on lg)
 *   4. Today         — reflection numbers
 *   5. Recent        — activity list (self-hides when empty)
 *   6. Statistics    — mini tiles
 */
import { type ReactNode } from "react";
import { HeroCard } from "./hero-card";
import { WeeklyMomentum } from "./weekly-momentum";
import { MissionChecklist } from "./mission-checklist";
import { CompanionSurface } from "./companion-surface";
import { DailyReflection } from "./daily-reflection";
import { RecentActivity } from "./recent-activity";
import { StatsMini } from "./stats-mini";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";

function Section({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="space-y-3">
      {label && (
        <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {label}
        </h2>
      )}
      {children}
    </section>
  );
}

export function RamanDashboard() {
  return (
    <div className="mx-auto max-w-5xl px-2 sm:px-0 pb-24 lg:pb-8 space-y-10 sm:space-y-12">
      <SectionErrorBoundary label="Today's goal">
        <HeroCard />
      </SectionErrorBoundary>

      <SectionErrorBoundary label="This week">
        <WeeklyMomentum />
      </SectionErrorBoundary>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <SectionErrorBoundary label="Today's mission">
          <Section label="Today's mission"><MissionChecklist /></Section>
        </SectionErrorBoundary>
        <SectionErrorBoundary label="Companion">
          <Section label="Companion"><CompanionSurface /></Section>
        </SectionErrorBoundary>
      </div>

      <SectionErrorBoundary label="Today">
        <Section label="Today"><DailyReflection /></Section>
      </SectionErrorBoundary>

      <SectionErrorBoundary label="Recent activity">
        <Section label="Recent"><RecentActivity /></Section>
      </SectionErrorBoundary>

      <SectionErrorBoundary label="Statistics">
        <Section label="Statistics"><StatsMini /></Section>
      </SectionErrorBoundary>
    </div>
  );
}
