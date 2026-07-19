export type JourneyStageId =
  | "started"
  | "reader"
  | "notes"
  | "quiz"
  | "flashcards"
  | "mindmap"
  | "infographic"
  | "revision"
  | "mock"
  | "mastered";

export interface JourneyStage {
  id: JourneyStageId;
  label: string;
  done: boolean;
  active: boolean;
}

export interface ChapterJourney {
  chapterId: string;
  chapterLabel: string;
  subject: string | null;
  stages: JourneyStage[];
  /** 0-100 */
  completion: number;
  /** 0-100 */
  mastery: number;
  /** 0-100 self/inferred confidence */
  confidence: number;
  /** Minutes remaining, estimated. */
  estimatedMinutesRemaining: number;
}
