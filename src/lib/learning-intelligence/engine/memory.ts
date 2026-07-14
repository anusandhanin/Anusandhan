/**
 * Learning Memory — remembers which recommendations the student
 * accepted / dismissed / ignored / completed. Used to age freshness and
 * demote repeatedly-ignored suggestions.
 *
 * In-memory today; swap the Map for a persisted store later without
 * changing consumers.
 */

import type { CapabilityId, LearningIntent } from "@/lib/learning-capabilities";

export type RecommendationOutcome =
  | "shown" | "accepted" | "dismissed" | "ignored" | "completed";

export interface RecommendationMemoryEntry {
  id: string;
  capability: CapabilityId;
  intent?: LearningIntent;
  reason: string;
  createdAt: number;
  outcomes: Array<{ outcome: RecommendationOutcome; at: number }>;
}

const perUser = new Map<string, Map<string, RecommendationMemoryEntry>>();

function bucket(user_id: string): Map<string, RecommendationMemoryEntry> {
  let b = perUser.get(user_id);
  if (!b) { b = new Map(); perUser.set(user_id, b); }
  return b;
}

export function recordRecommendation(
  user_id: string,
  entry: Omit<RecommendationMemoryEntry, "outcomes" | "createdAt"> &
    Partial<Pick<RecommendationMemoryEntry, "createdAt">>,
): RecommendationMemoryEntry {
  const b = bucket(user_id);
  const existing = b.get(entry.id);
  if (existing) return existing;
  const record: RecommendationMemoryEntry = {
    ...entry,
    createdAt: entry.createdAt ?? Date.now(),
    outcomes: [{ outcome: "shown", at: Date.now() }],
  };
  b.set(entry.id, record);
  return record;
}

export function recordOutcome(
  user_id: string, id: string, outcome: RecommendationOutcome,
): void {
  const b = bucket(user_id);
  const rec = b.get(id);
  if (!rec) return;
  rec.outcomes.push({ outcome, at: Date.now() });
}

export function listMemory(user_id: string): RecommendationMemoryEntry[] {
  return Array.from(bucket(user_id).values());
}

/** 0..1 — 1 means fresh (never shown), 0 means stale / repeatedly ignored. */
export function freshnessFor(
  user_id: string, capability: CapabilityId, intent?: LearningIntent,
): number {
  const list = listMemory(user_id).filter(
    (r) => r.capability === capability && (!intent || r.intent === intent),
  );
  if (!list.length) return 1;
  const ignored = list.filter((r) =>
    r.outcomes.some((o) => o.outcome === "ignored" || o.outcome === "dismissed"),
  ).length;
  const accepted = list.filter((r) =>
    r.outcomes.some((o) => o.outcome === "accepted" || o.outcome === "completed"),
  ).length;
  const last = list.reduce((m, r) => Math.max(m, r.createdAt), 0);
  const ageH = (Date.now() - last) / (1000 * 60 * 60);
  const ageBoost = Math.min(1, ageH / 24);
  const raw = 0.5 + 0.5 * ageBoost + 0.1 * accepted - 0.15 * ignored;
  return Math.max(0, Math.min(1, raw));
}

export function _resetLearningMemoryForTests(): void { perUser.clear(); }
