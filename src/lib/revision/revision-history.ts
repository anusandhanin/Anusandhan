/**
 * Revision History — append-only in-memory log of completed sessions.
 * Storage-agnostic; ready for a DB adapter in a future slice.
 */

import type { RevisionSessionSnapshot } from "./revision-sessions";
import type { RevisionMode } from "./revision-planner";

export type RevisionHistoryEntry = {
  session_id: string;
  user_id: string;
  correlation_id: string;
  plan_id: string;
  mode: RevisionMode;
  started_at?: string;
  ended_at?: string;
  reviewed_count: number;
  elapsed_ms: number;
  avg_confidence: number;
  concept_ids: string[];
};

const log: RevisionHistoryEntry[] = [];

export function recordRevisionSession(
  snap: RevisionSessionSnapshot, mode: RevisionMode,
): RevisionHistoryEntry {
  const total = snap.reviewed.length || 1;
  const entry: RevisionHistoryEntry = {
    session_id: snap.id,
    user_id: snap.user_id,
    correlation_id: snap.correlation_id,
    plan_id: snap.plan_id,
    mode,
    started_at: snap.started_at,
    ended_at: snap.ended_at,
    reviewed_count: snap.reviewed.length,
    elapsed_ms: snap.elapsed_ms,
    avg_confidence: snap.reviewed.reduce((s, r) => s + r.confidence, 0) / total,
    concept_ids: Array.from(new Set(snap.reviewed.flatMap((r) => r.concept_ids))),
  };
  log.push(entry);
  return entry;
}

export function listRevisionSessions(user_id?: string): RevisionHistoryEntry[] {
  return user_id ? log.filter((e) => e.user_id === user_id) : log.slice();
}

export function getRevisionSession(session_id: string): RevisionHistoryEntry | undefined {
  return log.find((e) => e.session_id === session_id);
}

export function _resetRevisionHistoryForTests(): void { log.length = 0; }
