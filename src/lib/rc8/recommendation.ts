/**
 * RC8 — Unified Recommendation Engine.
 *
 * Single source of truth for "what should the student do next?".
 * Every page/widget should call `recommendActions()` (or its
 * single-action shortcut `nextAction()`) instead of inventing local
 * ranking logic.
 *
 * Pure and deterministic: no network, no storage, no React. Safe for
 * SSR, loaders and unit tests.
 */
import { freshestEntry } from "@/lib/rc7/continuity";
import type { ContinuityEntry } from "@/lib/rc7/continuity";
import type { ActionReason, OrchestrationSignals, RankedAction, Surface } from "./types";

const MOMENTUM_MS = 1000 * 60 * 60 * 36;

/** Base scores by reason. Higher = surfaces first. Kept in one place so
 * the ranking is auditable and consistent across surfaces. */
const BASE: Record<ActionReason, number> = {
  "mock-review":    92,
  "resume":         85,
  "revision-due":   78,
  "weak-quiz-retry":72,
  "follow-up":      65,
  "mission":        60,
  "explore":        20,
};

function resumeLabel(entry: ContinuityEntry): string {
  switch (entry.kind) {
    case "chapter":      return `Continue: ${entry.title}`;
    case "conversation": return "Continue with Raman";
    case "mock":         return `Resume mock: ${entry.title}`;
    case "reader":       return "Return to reading";
    case "studio":       return `Back to ${entry.title}`;
    case "revision":     return "Continue revision";
  }
}

/**
 * Rank every candidate action from the given signals. Deterministic; the
 * caller can slice(0, N) to pick a Top-N per surface.
 */
export function recommendActions(signals: OrchestrationSignals): RankedAction[] {
  const now = signals.now ?? Date.now();
  const out: RankedAction[] = [];

  if (signals.pendingMockReviewId) {
    out.push({
      id: `mock-review:${signals.pendingMockReviewId}`,
      label: "Review your last mock",
      description: "Turn mistakes into mastery while they're still fresh.",
      href: `/mock/${signals.pendingMockReviewId}/review`,
      reason: "mock-review",
      score: BASE["mock-review"],
    });
  }

  const resume = signals.continuity ? freshestEntry(signals.continuity) : null;
  if (resume) {
    const ageMs = now - Date.parse(resume.updatedAt);
    const inFlow = Number.isFinite(ageMs) && ageMs < MOMENTUM_MS;
    // Decay: full score while in flow, gradual fall-off after.
    const decay = inFlow ? 0 : Math.min(30, Math.floor(ageMs / (MOMENTUM_MS * 2)) * 10);
    out.push({
      id: `resume:${resume.kind}:${resume.id}`,
      label: resumeLabel(resume),
      description: resume.subtitle ?? "Pick up right where you left off.",
      href: resume.href,
      reason: "resume",
      score: BASE.resume - decay,
      meta: { kind: resume.kind, progress: resume.progress, updatedAt: resume.updatedAt },
    });
  }

  if ((signals.revisionDueCount ?? 0) > 0) {
    const n = signals.revisionDueCount!;
    out.push({
      id: "revision-due",
      label: `Refresh ${n} concept${n === 1 ? "" : "s"}`,
      description: "A short review keeps what you've learned within reach.",
      href: "/revision",
      reason: "revision-due",
      // Larger backlogs are more urgent, capped so it never dwarfs a fresh mock.
      score: BASE["revision-due"] + Math.min(10, Math.floor(Math.log2(n + 1) * 3)),
      meta: { count: n },
    });
  }

  if (signals.weakQuizRetryId) {
    out.push({
      id: `weak-quiz:${signals.weakQuizRetryId}`,
      label: "Retry a weak quiz",
      description: "One more pass often closes the gap for good.",
      href: `/quiz/${signals.weakQuizRetryId}`,
      reason: "weak-quiz-retry",
      score: BASE["weak-quiz-retry"],
    });
  }

  if (signals.ramanFollowUp) {
    out.push({
      id: "raman-follow-up",
      label: signals.ramanFollowUp.title,
      description: "Raman set this aside for you.",
      href: signals.ramanFollowUp.href,
      reason: "follow-up",
      score: BASE["follow-up"],
    });
  }

  if (signals.mission) {
    out.push({
      id: "mission",
      label: signals.mission.headline,
      description: signals.mission.rationale ?? "Today's focus, chosen for you.",
      href: signals.mission.href,
      reason: "mission",
      score: BASE.mission,
    });
  }

  if (!out.length) {
    out.push({
      id: "explore",
      label: "Open your classroom",
      description: "Choose a chapter and start learning.",
      href: "/classroom",
      reason: "explore",
      score: BASE.explore,
    });
  }

  return out.sort((a, b) => (b.score - a.score) || a.id.localeCompare(b.id));
}

/** Convenience: single best next action for a given surface. */
export function nextAction(signals: OrchestrationSignals, _surface: Surface = "home"): RankedAction {
  return recommendActions(signals)[0]!;
}
