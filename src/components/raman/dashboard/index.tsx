/**
 * RamanDashboard — one continuous study workspace.
 *
 * Not a grid of cards. A single flowing surface where sections are
 * separated by whitespace and quiet labels, not borders. Every major
 * surface is fully clickable; nested cards are eliminated; spacing
 * follows an 8/16/24px scale.
 *
 * Reading order (mobile: linear · desktop: 2-column below the hero):
 *   Above the fold  → Hero · Mission · Companion
 *   First scroll    → Today (reflection) · This week
 *   Second scroll   → Recent · Statistics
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
    <div className="mx-auto max-w-5xl pb-24 lg:pb-8 space-y-10 sm:space-y-12">
      <SectionErrorBoundary label="Today's goal">
        <HeroCard />
      </SectionErrorBoundary>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <SectionErrorBoundary label="Mission">
          <Section label="Mission"><MissionChecklist /></Section>
        </SectionErrorBoundary>
        <SectionErrorBoundary label="Companion">
          <Section label="Companion"><CompanionSurface /></Section>
        </SectionErrorBoundary>
      </div>

      <SectionErrorBoundary label="Today">
        <Section label="Today"><DailyReflection /></Section>
      </SectionErrorBoundary>

      <SectionErrorBoundary label="This week">
        <Section label="This week"><WeeklyMomentum /></Section>
      </SectionErrorBoundary>

      <SectionErrorBoundary label="Recent">
        <Section label="Recent"><RecentActivity /></Section>
      </SectionErrorBoundary>

      <SectionErrorBoundary label="Statistics">
        <Section label="Statistics"><StatsMini /></Section>
      </SectionErrorBoundary>
    </div>
  );
}
