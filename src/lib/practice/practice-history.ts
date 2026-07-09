/**
 * Practice History.
 *
 * Append-only in-memory log of completed sessions and per-question
 * outcomes. Storage-agnostic — the same interface is expected to be
 * swapped for a DB adapter in a future slice. Never mutates the KG.
 */

import type { SessionSnapshot } from "./practice-session";
import type { EvaluationResult } from "./practice-scoring";

export type HistoryEntry = {
  session_id: string;
  user_id: string;
  correlation_id: string;
  mode: SessionSnapshot["config"]["mode"];
  started_at?: string;
  ended_at?: string;
  question_count: number;
  accuracy: number;
  mastery_gain: number;
  hints_used: number;
  solutions_viewed: number;
  outcomes: Array<{
    question_id: string;
    concept_ids: string[];
    result: EvaluationResult;
  }>;
};

const log: HistoryEntry[] = [];

export function recordSession(user_id: string, snap: SessionSnapshot): HistoryEntry {
  const total = snap.outcomes.length || 1;
  const entry: HistoryEntry = {
    session_id: snap.id,
    user_id,
    correlation_id: snap.config.mode + ":" + snap.id,
    mode: snap.config.mode,
    started_at: snap.started_at,
    ended_at: snap.ended_at,
    question_count: snap.outcomes.length,
    accuracy: snap.outcomes.reduce((s, o) => s + o.result.accuracy, 0) / total,
    mastery_gain: snap.outcomes.reduce((s, o) => s + o.result.mastery_gain, 0),
    hints_used: Object.values(snap.hints_revealed_by_qid).reduce((a, b) => a + b, 0),
    solutions_viewed: snap.solution_viewed_qids.size,
    outcomes: snap.outcomes.map((o) => ({
      question_id: o.question.id,
      concept_ids: o.question.linked.concept_ids ?? [],
      result: o.result,
    })),
  };
  log.push(entry);
  return entry;
}

export function listSessions(user_id?: string): HistoryEntry[] {
  return user_id ? log.filter((e) => e.user_id === user_id) : log.slice();
}

export function getSession(session_id: string): HistoryEntry | undefined {
  return log.find((e) => e.session_id === session_id);
}

export function _resetHistoryForTests(): void {
  log.length = 0;
}
