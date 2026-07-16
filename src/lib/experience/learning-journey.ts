/**
 * Learning Journey — stage resolver (RC1 Experience).
 *
 * Reframes the modules as a single continuous journey:
 *   Present → Understand → Practice → Revise → Master
 *
 * A pure function decides where the learner should be next based on
 * lightweight signals; UI cards render the resolved stage instead of
 * exposing raw module choices.
 */

export type JourneyStage = "present" | "understand" | "practice" | "revise" | "master";

export interface JourneySignals {
  /** 0..1 how much of the chapter's reading is complete. */
  reading_progress?: number;
  /** 0..1 average practice accuracy on this chapter. */
  practice_accuracy?: number;
  /** Number of due revision items for this chapter. */
  due_revisions?: number;
  /** 0..1 mastery estimate (SRS-derived). */
  mastery?: number;
  /** Timestamp (iso) of the most recent activity on this chapter. */
  last_activity_at?: string;
}

export interface JourneyRecommendation {
  stage: JourneyStage;
  title: string;
  rationale: string;
  suggested_module: "reader" | "quiz" | "flashcards" | "raman" | "mock" | "revision";
}

const STAGE_ORDER: JourneyStage[] = ["present", "understand", "practice", "revise", "master"];

export function resolveJourneyStage(s: JourneySignals): JourneyStage {
  const reading = s.reading_progress ?? 0;
  const accuracy = s.practice_accuracy ?? 0;
  const due = s.due_revisions ?? 0;
  const mastery = s.mastery ?? 0;

  if (mastery >= 0.85 && due === 0) return "master";
  if (due > 0) return "revise";
  if (reading >= 0.8 && accuracy < 0.7) return "practice";
  if (reading >= 0.3) return "understand";
  return "present";
}

export function recommendNext(s: JourneySignals): JourneyRecommendation {
  const stage = resolveJourneyStage(s);
  switch (stage) {
    case "present":
      return {
        stage, title: "Start with a short overview",
        rationale: "You haven't opened this chapter yet — a brief read sets context.",
        suggested_module: "reader",
      };
    case "understand":
      return {
        stage, title: "Continue reading",
        rationale: "You've started this chapter — a few more minutes will complete the picture.",
        suggested_module: "reader",
      };
    case "practice":
      return {
        stage, title: "Practice what you read",
        rationale: `Reading is nearly done and your accuracy is ${Math.round((s.practice_accuracy ?? 0) * 100)}% — practice will consolidate it.`,
        suggested_module: "quiz",
      };
    case "revise":
      return {
        stage, title: `Revise ${s.due_revisions ?? 0} due items`,
        rationale: "Spaced-repetition items are due today — clearing them protects long-term memory.",
        suggested_module: "revision",
      };
    case "master":
      return {
        stage, title: "Take a challenge",
        rationale: "You've mastered this chapter — a timed mock will confirm exam readiness.",
        suggested_module: "mock",
      };
  }
}

export function nextStage(stage: JourneyStage): JourneyStage | null {
  const i = STAGE_ORDER.indexOf(stage);
  return i >= 0 && i < STAGE_ORDER.length - 1 ? STAGE_ORDER[i + 1] : null;
}
