/**
 * RC8 — Celebration detection.
 *
 * Deterministic classifier for meaningful milestones. UI decides *how*
 * to celebrate (toast, sheet, confetti); this module decides *whether*
 * and *what to say*. Reuses RC7 completion vocabulary where relevant.
 */
import { completionCopy, type CompletionKind } from "@/lib/rc7/completion";

export type MilestoneKind =
  | "first-chapter-mastered"
  | "streak-10"
  | "weak-topic-recovered"
  | "mock-improved"
  | "revision-cleared";

export interface MilestoneInput {
  chaptersMastered?: number;
  streakDays?: number;
  weakTopicsRecoveredThisWeek?: number;
  latestMockDeltaPct?: number;   // vs previous mock
  revisionBacklogBefore?: number;
  revisionBacklogAfter?: number;
}

export interface Milestone {
  kind: MilestoneKind;
  title: string;
  body: string;
  tone: "calm" | "warm" | "proud";
}

const COPY: Record<MilestoneKind, { title: string; body: string; tone: Milestone["tone"] }> = {
  "first-chapter-mastered": { title: "First chapter mastered", body: "The pattern of mastery starts here.", tone: "proud" },
  "streak-10":              { title: "Ten days in a row",       body: "Consistency is your quiet advantage.", tone: "warm" },
  "weak-topic-recovered":   { title: "A weak topic, recovered", body: "This one used to trip you up. Not anymore.", tone: "proud" },
  "mock-improved":          { title: "Mock score improved",     body: "The review work is showing up on the scorecard.", tone: "proud" },
  "revision-cleared":       { title: "Revision cleared",        body: "Every card that was due is now fresh.", tone: "calm" },
};

export function detectMilestones(input: MilestoneInput): Milestone[] {
  const out: Milestone[] = [];
  if (input.chaptersMastered === 1) out.push({ kind: "first-chapter-mastered", ...COPY["first-chapter-mastered"] });
  if (input.streakDays === 10) out.push({ kind: "streak-10", ...COPY["streak-10"] });
  if ((input.weakTopicsRecoveredThisWeek ?? 0) >= 1) out.push({ kind: "weak-topic-recovered", ...COPY["weak-topic-recovered"] });
  if ((input.latestMockDeltaPct ?? 0) >= 5) out.push({ kind: "mock-improved", ...COPY["mock-improved"] });
  if ((input.revisionBacklogBefore ?? 0) > 0 && (input.revisionBacklogAfter ?? 0) === 0) {
    out.push({ kind: "revision-cleared", ...COPY["revision-cleared"] });
  }
  return out;
}

/** Bridge to RC7 completion copy for workflow endings. */
export function completionMilestone(kind: CompletionKind) {
  return completionCopy(kind);
}
