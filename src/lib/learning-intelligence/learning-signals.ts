/**
 * Learning Signals — normalized snapshot of the student's recent behavior
 * across Reader / Notes / Flashcards / Practice / Revision / Mocks /
 * Daily Mission / Raman. This module does NOT collect or persist data —
 * upstream modules push a snapshot in, this defines the shape and helpers.
 */

export type ReadingBehavior = {
  words_read: number;
  words_per_minute: number;
  highlights_count: number;
  annotations_count: number;
  bookmarks_count: number;
  sessions_last_7d: number;
};

export type NotesActivity = {
  notes_created: number;
  ai_notes_created: number;
  ai_uses: number;
};

export type FlashcardsActivity = {
  reviews: number;
  accuracy: number;    // 0..1
  streak_days: number;
};

export type PracticeActivity = {
  questions_answered: number;
  accuracy: number;    // 0..1
  hints_used: number;
  mastery_delta: number;
};

export type RevisionActivity = {
  sessions: number;
  streak_days: number;
  retention_index: number; // 0..1
  recovery_rate: number;   // 0..1
};

export type MocksActivity = {
  attempts: number;
  best_score: number;      // 0..1
  last_score: number;      // 0..1
  weak_sections: string[];
};

export type StudyHabits = {
  session_length_min: number;
  preferred_hours: number[];        // 0..23
  learning_velocity: number;        // questions/min effective
  streak_days: number;
};

export type MasterySignals = {
  mastered_concepts: string[];
  weak_concepts: string[];
  forgotten_concepts: string[];
  recent_mistake_concepts: string[];
  concept_mastery: Record<string, number>; // 0..1
};

export type ExamSignals = {
  exam?: string;
  subject?: string;
  days_to_exam?: number;
  exam_importance?: number; // 0..1
};

export type LearningSignals = {
  user_id: string;
  captured_at: string;
  reading: ReadingBehavior;
  notes: NotesActivity;
  flashcards: FlashcardsActivity;
  practice: PracticeActivity;
  revision: RevisionActivity;
  mocks: MocksActivity;
  habits: StudyHabits;
  mastery: MasterySignals;
  exam: ExamSignals;
};

export function emptySignals(user_id: string): LearningSignals {
  return {
    user_id,
    captured_at: new Date().toISOString(),
    reading:    { words_read: 0, words_per_minute: 0, highlights_count: 0, annotations_count: 0, bookmarks_count: 0, sessions_last_7d: 0 },
    notes:      { notes_created: 0, ai_notes_created: 0, ai_uses: 0 },
    flashcards: { reviews: 0, accuracy: 0, streak_days: 0 },
    practice:   { questions_answered: 0, accuracy: 0, hints_used: 0, mastery_delta: 0 },
    revision:   { sessions: 0, streak_days: 0, retention_index: 0, recovery_rate: 0 },
    mocks:      { attempts: 0, best_score: 0, last_score: 0, weak_sections: [] },
    habits:     { session_length_min: 0, preferred_hours: [], learning_velocity: 0, streak_days: 0 },
    mastery:    { mastered_concepts: [], weak_concepts: [], forgotten_concepts: [], recent_mistake_concepts: [], concept_mastery: {} },
    exam:       {},
  };
}

/** Shallow-merge partial signals over a base snapshot. */
export function mergeSignals(
  base: LearningSignals, patch: Partial<LearningSignals>,
): LearningSignals {
  return {
    ...base,
    ...patch,
    captured_at: new Date().toISOString(),
    reading:    { ...base.reading,    ...(patch.reading    ?? {}) },
    notes:      { ...base.notes,      ...(patch.notes      ?? {}) },
    flashcards: { ...base.flashcards, ...(patch.flashcards ?? {}) },
    practice:   { ...base.practice,   ...(patch.practice   ?? {}) },
    revision:   { ...base.revision,   ...(patch.revision   ?? {}) },
    mocks:      { ...base.mocks,      ...(patch.mocks      ?? {}) },
    habits:     { ...base.habits,     ...(patch.habits     ?? {}) },
    mastery:    { ...base.mastery,    ...(patch.mastery    ?? {}) },
    exam:       { ...base.exam,       ...(patch.exam       ?? {}) },
  };
}
