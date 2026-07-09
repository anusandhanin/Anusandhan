/**
 * Session History — append-only in-memory log of completed study
 * sessions + their summaries. Storage-agnostic; DB adapter later.
 */

import type { StudySessionSnapshot } from "./session-state";
import type { StudySessionSummary } from "./session-engine";

export type StudyHistoryEntry = {
  session_id: string;
  user_id: string;
  correlation_id: string;
  plan_id: string;
  session_type: StudySessionSnapshot["session_type"];
  started_at?: string;
  ended_at?: string;
  elapsed_ms: number;
  steps_completed: number;
  adaptations: number;
  breaks_taken: number;
  summary?: StudySessionSummary;
};

const log: StudyHistoryEntry[] = [];

export function recordStudySession(
  snap: StudySessionSnapshot, summary?: StudySessionSummary,
): StudyHistoryEntry {
  const entry: StudyHistoryEntry = {
    session_id: snap.id,
    user_id: snap.user_id,
    correlation_id: snap.correlation_id,
    plan_id: snap.plan_id,
    session_type: snap.session_type,
    started_at: snap.started_at,
    ended_at: snap.ended_at,
    elapsed_ms: snap.elapsed_ms,
    steps_completed: snap.outcomes.length,
    adaptations: snap.adaptations.length,
    breaks_taken: snap.breaks_taken,
    summary,
  };
  log.push(entry);
  return entry;
}

export function listStudySessions(user_id?: string): StudyHistoryEntry[] {
  return user_id ? log.filter((e) => e.user_id === user_id) : log.slice();
}
export function getStudySession(session_id: string): StudyHistoryEntry | undefined {
  return log.find((e) => e.session_id === session_id);
}
export function _resetStudyHistoryForTests(): void { log.length = 0; }
