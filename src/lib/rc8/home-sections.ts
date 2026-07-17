/**
 * RC8 — Adaptive Home layout.
 *
 * Given orchestration signals, return which Home sections should render
 * and in what order. Sections that carry no value today are hidden.
 * The Home component reads this and calls its existing renderers — no
 * new visual language is introduced.
 */
import type { HomeLayout, HomeSectionKey, OrchestrationSignals } from "./types";

interface WeightedSection {
  key: HomeSectionKey;
  weight: number;
}

export function computeHomeLayout(signals: OrchestrationSignals): HomeLayout {
  const sections: WeightedSection[] = [];

  if (signals.pendingMockReviewId) {
    sections.push({ key: "upcoming-mock", weight: 95 });
  }

  const hasResume = signals.continuity && Object.values(signals.continuity.entries ?? {}).length > 0;
  if (hasResume) sections.push({ key: "resume-study", weight: 90 });

  if (signals.mission) sections.push({ key: "todays-mission", weight: 80 });

  if ((signals.revisionDueCount ?? 0) > 0) {
    sections.push({ key: "needs-review", weight: 70 });
  }

  if (signals.ramanFollowUp) sections.push({ key: "raman-follow-up", weight: 55 });

  // Celebration if streak is meaningful; hidden otherwise.
  if ((signals.streakDays ?? 0) >= 3) {
    sections.push({ key: "recent-achievement", weight: 40 });
  }

  const ordered = sections
    .sort((a, b) => b.weight - a.weight)
    .map((s) => s.key);

  return { visible: ordered, order: ordered };
}

export function shouldShowSection(layout: HomeLayout, key: HomeSectionKey): boolean {
  return layout.visible.includes(key);
}
