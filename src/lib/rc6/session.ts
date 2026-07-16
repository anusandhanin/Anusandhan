/**
 * RC6 — Unified Study Session.
 *
 * Replaces the mental model of "separate activities" with one
 * continuous session that records the full journey (Read → Ask
 * Raman → Notes → Flashcards → Quiz → PYQs → Mistakes). Storage-
 * agnostic in-memory registry; a future slice can swap for a DB
 * adapter without touching consumers.
 */

import type { SessionActivity, SessionActivityKind, UnifiedSession } from "./types";

const sessions = new Map<string, UnifiedSession>();

function id(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function startSession(userId: string, seedConceptIds: string[] = []): UnifiedSession {
  const now = new Date().toISOString();
  const s: UnifiedSession = {
    id: id("session"),
    userId,
    startedAt: now,
    updatedAt: now,
    activities: [],
    primaryConceptIds: [...new Set(seedConceptIds)],
    status: "active",
  };
  sessions.set(s.id, s);
  return s;
}

export function activeSessionFor(userId: string): UnifiedSession | undefined {
  for (const s of sessions.values()) {
    if (s.userId === userId && s.status === "active") return s;
  }
  return undefined;
}

export function appendActivity(
  sessionId: string,
  activity: Omit<SessionActivity, "id" | "startedAt"> & { startedAt?: string },
): UnifiedSession | undefined {
  const s = sessions.get(sessionId);
  if (!s) return undefined;
  const entry: SessionActivity = {
    id: id("act"),
    startedAt: activity.startedAt ?? new Date().toISOString(),
    ...activity,
  };
  s.activities.push(entry);
  if (entry.conceptIds) {
    for (const c of entry.conceptIds) {
      if (!s.primaryConceptIds.includes(c)) s.primaryConceptIds.push(c);
    }
  }
  s.updatedAt = new Date().toISOString();
  return s;
}

export function completeSession(sessionId: string): UnifiedSession | undefined {
  const s = sessions.get(sessionId);
  if (!s) return undefined;
  s.status = "completed";
  s.updatedAt = new Date().toISOString();
  return s;
}

export function suggestNextActivity(session: UnifiedSession): SessionActivityKind | undefined {
  const done = new Set(session.activities.map((a) => a.kind));
  const flow: SessionActivityKind[] = [
    "read", "ask_raman", "generate_notes",
    "review_flashcards", "solve_quiz", "attempt_pyqs", "review_mistakes",
  ];
  return flow.find((k) => !done.has(k));
}

export function _resetSessionsForTests(): void { sessions.clear(); }
