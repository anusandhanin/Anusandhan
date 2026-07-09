/**
 * Experience Context — unified snapshot Raman uses for every request.
 *
 * Additive: consumers pass whatever they already have from Reader,
 * Notes, Flashcards, Practice, Revision, Mocks, KG, Daily Mission and
 * Learning Intelligence. This module never fetches or recomputes any of
 * those sources.
 */

export type ExperienceSurface =
  | "home" | "classroom" | "reader" | "notes" | "flashcards"
  | "practice" | "revision" | "study-session" | "exam-hub"
  | "raman" | "other";

export type DeviceKind = "desktop" | "tablet" | "mobile" | "unknown";

export type ExperiencePreferences = {
  language?: string;
  explanation_depth?: "brief" | "standard" | "deep";
  style?: "visual" | "textual" | "mixed" | "example-heavy" | "socratic";
  difficulty?: "easy" | "medium" | "hard" | "expert";
};

export type ExperienceContext = {
  user_id: string;
  correlation_id: string;
  timestamp: string;
  surface: ExperienceSurface;
  device: DeviceKind;
  current_page?: string;

  exam?: string;
  subject?: string;
  chapter_id?: string;
  note_id?: string;
  paragraph_index?: number | null;

  student?: {
    name?: string;
    class_level?: string;
    goals?: string[];
  };

  reader?: {
    quote?: string;
    surrounding?: string[];
    concept_ids?: string[];
    highlights_count?: number;
  };
  workspace?: {
    open_panels?: string[];
    note_ids?: string[];
    flashcard_ids?: string[];
  };
  history?: {
    practice_recent_accuracy?: number;
    revision_streak_days?: number;
    mocks_last_score?: number;
    conversation?: Array<{ role: "user" | "assistant"; content: string; ts?: string }>;
  };
  weak_concepts?: string[];
  forgotten_concepts?: string[];
  daily_mission?: { id?: string; focus?: string; minutes?: number };
  learning?: {
    confidence?: number;
    exam_readiness?: number;
    consistency?: number;
    momentum?: "low" | "steady" | "high" | "peak";
  };
  grounding_ref?: string;
  preferences?: ExperiencePreferences;
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function buildExperienceContext(
  partial: Partial<ExperienceContext> & { user_id: string; surface: ExperienceSurface },
): ExperienceContext {
  return {
    correlation_id: partial.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    device: partial.device ?? "unknown",
    ...partial,
  };
}
