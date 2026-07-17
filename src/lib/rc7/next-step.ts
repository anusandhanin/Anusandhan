/**
 * RC7 Next-Step Resolver — deterministic "what should I do next?"
 *
 * Consumes lightweight inputs (mission, continuity, readiness band) and
 * returns a single recommended action. No side effects, no network
 * calls; safe for loaders, SSR, and unit tests.
 *
 * The resolver intentionally ranks *momentum* over novelty: if the
 * student was mid-chapter, resuming beats a fresh recommendation.
 */
import type { ContinuitySnapshot, ContinuityEntry } from "./continuity";
import { freshestEntry } from "./continuity";

export type NextStepReason =
  | "resume"
  | "mission"
  | "revision-due"
  | "mock-review"
  | "explore";

export interface NextStep {
  label: string;
  description: string;
  href: string;
  reason: NextStepReason;
  /** Origin entry when reason === "resume". */
  entry?: ContinuityEntry;
}

export interface NextStepInputs {
  continuity?: ContinuitySnapshot | null;
  mission?: { headline: string; href: string; rationale?: string } | null;
  revisionDueCount?: number;
  pendingMockReviewId?: string | null;
}

const MOMENTUM_MS = 1000 * 60 * 60 * 36; // 36h — still "in flow"

function isFresh(iso: string, now = Date.now()): boolean {
  const t = Date.parse(iso);
  return Number.isFinite(t) && now - t < MOMENTUM_MS;
}

export function resolveNextStep(input: NextStepInputs): NextStep {
  const { continuity, mission, revisionDueCount = 0, pendingMockReviewId } = input;

  // 1. Fresh mock waiting to be reviewed — highest priority, learning
  //    from mistakes decays fast.
  if (pendingMockReviewId) {
    return {
      label: "Review your last mock",
      description: "Turn mistakes into mastery while they're still fresh.",
      href: `/mock/${pendingMockReviewId}/review`,
      reason: "mock-review",
    };
  }

  // 2. Resume in-flow activity.
  const resume = continuity ? freshestEntry(continuity) : null;
  if (resume && isFresh(resume.updatedAt)) {
    return {
      label: resumeLabel(resume),
      description: resume.subtitle ?? "Pick up right where you left off.",
      href: resume.href,
      reason: "resume",
      entry: resume,
    };
  }

  // 3. Revision due — protects long-term retention.
  if (revisionDueCount > 0) {
    return {
      label: `Refresh ${revisionDueCount} concept${revisionDueCount === 1 ? "" : "s"}`,
      description: "A short review keeps what you've learned within reach.",
      href: "/revision",
      reason: "revision-due",
    };
  }

  // 4. Today's mission.
  if (mission) {
    return {
      label: mission.headline,
      description: mission.rationale ?? "Today's focus, chosen for you.",
      href: mission.href,
      reason: "mission",
    };
  }

  // 5. Fallback — invite exploration.
  return {
    label: "Open your classroom",
    description: "Choose a chapter and start learning.",
    href: "/classroom",
    reason: "explore",
  };
}

function resumeLabel(entry: ContinuityEntry): string {
  switch (entry.kind) {
    case "chapter":       return `Continue: ${entry.title}`;
    case "conversation":  return `Continue with Raman`;
    case "mock":          return `Resume mock: ${entry.title}`;
    case "reader":        return `Return to reading`;
    case "studio":        return `Back to ${entry.title}`;
    case "revision":      return `Continue revision`;
  }
}
