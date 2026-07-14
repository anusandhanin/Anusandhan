/**
 * Journey Memory — tracks started, active, paused, completed and
 * abandoned journeys per user. In-memory only (matches sibling engines).
 * Feeds Persona via observers.
 */

import type { JourneyGoal, JourneyInstance, JourneyStatus } from "./types";

interface UserStore {
  active?: JourneyInstance;
  history: JourneyInstance[];
}

const stores = new Map<string, UserStore>();

function ensure(userId: string): UserStore {
  let s = stores.get(userId);
  if (!s) { s = { history: [] }; stores.set(userId, s); }
  return s;
}

export function saveJourney(j: JourneyInstance): void {
  const s = ensure(j.userId);
  if (j.status === "active" || j.status === "paused") {
    s.active = j;
  } else {
    if (s.active?.id === j.id) s.active = undefined;
    // Deduplicate by id
    s.history = [j, ...s.history.filter((h) => h.id !== j.id)].slice(0, 100);
  }
}

export function getActiveJourney(userId: string): JourneyInstance | null {
  return ensure(userId).active ?? null;
}

export function listJourneyHistory(userId: string): JourneyInstance[] {
  return ensure(userId).history.slice();
}

export interface JourneyMemoryStats {
  started: number;
  completed: number;
  abandoned: number;
  paused: number;
  completionRate: number;
  averageMinutes: number;
  preferredMinutes: number | null;
  countsByGoal: Partial<Record<JourneyGoal, number>>;
  successByGoal: Partial<Record<JourneyGoal, number>>;
}

export function getJourneyStats(userId: string): JourneyMemoryStats {
  const s = ensure(userId);
  const all = s.active ? [s.active, ...s.history] : s.history;
  const by = (st: JourneyStatus) => all.filter((j) => j.status === st).length;
  const started = all.length;
  const completed = by("completed");
  const abandoned = by("abandoned");
  const paused = by("paused");
  const finished = all.filter((j) => j.status === "completed");
  const totalMin = finished.reduce((a, j) => a + j.minutesSpent, 0);
  const avg = finished.length ? totalMin / finished.length : 0;
  const preferred = finished.length ? Math.round(avg) : null;

  const counts: Partial<Record<JourneyGoal, number>> = {};
  const success: Partial<Record<JourneyGoal, number>> = {};
  for (const j of all) counts[j.goal] = (counts[j.goal] ?? 0) + 1;
  for (const j of finished) success[j.goal] = (success[j.goal] ?? 0) + 1;

  return {
    started, completed, abandoned, paused,
    completionRate: started ? completed / started : 0,
    averageMinutes: avg,
    preferredMinutes: preferred,
    countsByGoal: counts,
    successByGoal: success,
  };
}

export function _resetJourneyMemoryForTests(): void { stores.clear(); }
