/**
 * Concept evidence store — aggregates learning signals from existing
 * capabilities (Reader, Quiz, Mock, Flashcards, Mistake Book, Raman,
 * Planner, Journeys) against a concept id.
 *
 * This layer does NOT own the raw analytics — those still live in the
 * existing tables and services. It projects those signals into a single
 * per-concept view so downstream ranking / recommendation code has one
 * canonical read model.
 */

import type { ConceptEvidence, ConceptId } from "./types";

const store = new Map<string, ConceptEvidence>();

function key(userId: string, conceptId: ConceptId) {
  return `${userId}::${conceptId}`;
}

function ensure(userId: string, conceptId: ConceptId): ConceptEvidence {
  const k = key(userId, conceptId);
  let ev = store.get(k);
  if (!ev) {
    ev = {
      conceptId,
      userId,
      readingSeconds: 0,
      flashcardReviews: 0,
      revisionCount: 0,
      mistakes: 0,
      hintsUsed: 0,
      questionsAttempted: 0,
      ramanTurns: 0,
      plannerSessions: 0,
      journeyParticipations: 0,
    };
    store.set(k, ev);
  }
  return ev;
}

export type EvidenceSignal =
  | { kind: "read"; seconds: number }
  | { kind: "quiz"; accuracy: number; attempted: number; hintsUsed?: number }
  | { kind: "mock"; accuracy: number; attempted: number }
  | { kind: "flashcard"; reviews: number }
  | { kind: "revision" }
  | { kind: "mistake"; count?: number }
  | { kind: "raman"; turns?: number }
  | { kind: "planner" }
  | { kind: "journey" };

export function recordEvidence(
  userId: string,
  conceptId: ConceptId,
  signal: EvidenceSignal,
): ConceptEvidence {
  const ev = ensure(userId, conceptId);
  const now = new Date().toISOString();
  switch (signal.kind) {
    case "read":
      ev.readingSeconds += Math.max(0, signal.seconds);
      break;
    case "quiz":
      ev.quizAccuracy = blend(ev.quizAccuracy, signal.accuracy);
      ev.questionsAttempted += signal.attempted;
      ev.hintsUsed += signal.hintsUsed ?? 0;
      break;
    case "mock":
      ev.mockAccuracy = blend(ev.mockAccuracy, signal.accuracy);
      ev.questionsAttempted += signal.attempted;
      break;
    case "flashcard":
      ev.flashcardReviews += signal.reviews;
      break;
    case "revision":
      ev.revisionCount += 1;
      break;
    case "mistake":
      ev.mistakes += signal.count ?? 1;
      break;
    case "raman":
      ev.ramanTurns += signal.turns ?? 1;
      break;
    case "planner":
      ev.plannerSessions += 1;
      break;
    case "journey":
      ev.journeyParticipations += 1;
      break;
  }
  ev.lastSignalAt = now;
  return ev;
}

function blend(prev: number | undefined, next: number): number {
  if (prev === undefined) return next;
  return prev * 0.7 + next * 0.3;
}

export function getEvidence(userId: string, conceptId: ConceptId): ConceptEvidence | undefined {
  return store.get(key(userId, conceptId));
}

export function listEvidenceForUser(userId: string): ConceptEvidence[] {
  return [...store.values()].filter((e) => e.userId === userId);
}

export function _resetEvidenceForTests() {
  store.clear();
}
