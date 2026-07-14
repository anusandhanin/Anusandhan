/**
 * Concept state — canonical per-user, per-concept mastery/confidence/
 * retention view. Derived from evidence but cached so ranking code
 * doesn't recompute on every call.
 */

import { getEvidence, listEvidenceForUser } from "./evidence";
import type { ConceptEvidence, ConceptId, ConceptState } from "./types";
import { clamp01 } from "./util";

const store = new Map<string, ConceptState>();

function key(userId: string, conceptId: ConceptId) {
  return `${userId}::${conceptId}`;
}

export function computeState(userId: string, conceptId: ConceptId): ConceptState {
  const ev = getEvidence(userId, conceptId);
  const state = deriveState(userId, conceptId, ev);
  store.set(key(userId, conceptId), state);
  return state;
}

export function getState(userId: string, conceptId: ConceptId): ConceptState {
  return store.get(key(userId, conceptId)) ?? computeState(userId, conceptId);
}

export function listUserState(userId: string): ConceptState[] {
  // Ensure every concept with evidence has a fresh state entry.
  for (const ev of listEvidenceForUser(userId)) computeState(userId, ev.conceptId);
  return [...store.values()].filter((s) => s.userId === userId);
}

export function updateState(userId: string, conceptId: ConceptId, patch: Partial<ConceptState>): ConceptState {
  const prev = getState(userId, conceptId);
  const next: ConceptState = { ...prev, ...patch, updatedAt: new Date().toISOString() };
  store.set(key(userId, conceptId), next);
  return next;
}

function deriveState(userId: string, conceptId: ConceptId, ev?: ConceptEvidence): ConceptState {
  const now = new Date();
  if (!ev) {
    return {
      conceptId,
      userId,
      mastery: 0,
      confidence: 0,
      retention: 0,
      momentum: 0,
      revisionStatus: "fresh",
      practiceStatus: "untouched",
      learningPriority: 0.5,
      updatedAt: now.toISOString(),
    };
  }

  const quiz = ev.quizAccuracy ?? 0;
  const mock = ev.mockAccuracy ?? 0;
  const accuracy = quiz && mock ? (quiz + mock) / 2 : quiz || mock;

  const mastery = clamp01(accuracy * 0.7 + Math.min(1, ev.flashcardReviews / 20) * 0.15 + Math.min(1, ev.revisionCount / 5) * 0.15);
  const confidence = clamp01(mastery - Math.min(0.3, ev.hintsUsed / 20));
  const daysSince = ev.lastSignalAt ? (now.getTime() - new Date(ev.lastSignalAt).getTime()) / 86_400_000 : 30;
  const retention = clamp01(mastery * Math.exp(-daysSince / 21));

  const mistakePenalty = Math.min(0.5, ev.mistakes / 20);
  const momentum = clamp01(mastery - retention - mistakePenalty * 0.3) * 2 - 1;

  const revisionStatus: ConceptState["revisionStatus"] =
    mastery >= 0.9 && retention >= 0.75 ? "mastered"
      : daysSince > 14 ? "overdue"
      : daysSince > 5 ? "due"
      : "fresh";

  const practiceStatus: ConceptState["practiceStatus"] =
    mastery >= 0.9 ? "mastered"
      : ev.questionsAttempted >= 15 ? "reviewed"
      : ev.questionsAttempted > 0 ? "in_progress"
      : "untouched";

  const learningPriority = clamp01(
    (1 - retention) * 0.5 + mistakePenalty * 0.3 + (revisionStatus === "overdue" ? 0.2 : 0),
  );

  const nextReview = new Date(now.getTime() + Math.max(1, Math.round((mastery + 0.2) * 10)) * 86_400_000);

  return {
    conceptId,
    userId,
    mastery,
    confidence,
    retention,
    momentum,
    revisionStatus,
    practiceStatus,
    learningPriority,
    lastReviewedAt: ev.lastSignalAt,
    nextReviewAt: nextReview.toISOString(),
    updatedAt: now.toISOString(),
  };
}

export function _resetStateForTests() {
  store.clear();
}
