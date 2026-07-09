/**
 * Reader AI Memory.
 *
 * Persists lightweight Reader-specific learning signals per-user and
 * reads from the shared `raman-memory` learning cache. Backed by
 * localStorage; no schema change required.
 */

import {
  readLearningMemory,
  type LearningMemory,
  type MasteryLevel,
} from "@/lib/raman-memory";

export type ReaderMemoryDelta = {
  concepts_touched?: string[];
  struggled?: string[];
  revised?: string[];
  misconception?: string;
  mastery_hint?: { topic: string; mastery: MasteryLevel };
};

export type ReaderConceptMemory = {
  topic: string;
  mastery: MasteryLevel;
  encounters: number;
  lastSeen: number;
  struggled: boolean;
  revised: boolean;
};

export type ReaderMemoryState = {
  version: 1;
  updatedAt: number;
  concepts: Record<string, ReaderConceptMemory>;
  misconceptions: string[];
};

const MAX_CONCEPTS = 60;
const MAX_MISCONCEPTIONS = 12;
const KEY = (userId: string) => `reader-ai-memory:${userId}`;

function safeLocal(): Storage | null {
  try { return typeof window === "undefined" ? null : window.localStorage; }
  catch { return null; }
}

function emptyState(): ReaderMemoryState {
  return { version: 1, updatedAt: Date.now(), concepts: {}, misconceptions: [] };
}

function loadState(userId: string): ReaderMemoryState {
  const ls = safeLocal();
  if (!ls) return emptyState();
  try {
    const raw = ls.getItem(KEY(userId));
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as ReaderMemoryState;
    return parsed && parsed.version === 1 ? parsed : emptyState();
  } catch { return emptyState(); }
}

function saveState(userId: string, state: ReaderMemoryState): void {
  const ls = safeLocal();
  if (!ls) return;
  try { ls.setItem(KEY(userId), JSON.stringify(state)); } catch { /* quota */ }
}

function touch(
  state: ReaderMemoryState,
  label: string,
  patch: Partial<ReaderConceptMemory>,
): void {
  const key = label.toLowerCase();
  const prev = state.concepts[key];
  state.concepts[key] = {
    topic: label,
    mastery: prev?.mastery ?? "learning",
    encounters: (prev?.encounters ?? 0) + 1,
    lastSeen: Date.now(),
    struggled: prev?.struggled ?? false,
    revised: prev?.revised ?? false,
    ...patch,
  };
}

export function recordReaderMemory(userId: string, delta: ReaderMemoryDelta): ReaderMemoryState {
  const state = loadState(userId);
  for (const c of delta.concepts_touched ?? []) touch(state, c, {});
  for (const c of delta.struggled ?? []) touch(state, c, { struggled: true, mastery: "learning" });
  for (const c of delta.revised ?? []) touch(state, c, { revised: true });
  if (delta.mastery_hint) touch(state, delta.mastery_hint.topic, { mastery: delta.mastery_hint.mastery });
  if (delta.misconception) {
    state.misconceptions.push(delta.misconception);
    state.misconceptions = state.misconceptions.slice(-MAX_MISCONCEPTIONS);
  }
  // Bound concept count — drop the least-recent entries.
  const entries = Object.values(state.concepts).sort((a, b) => b.lastSeen - a.lastSeen).slice(0, MAX_CONCEPTS);
  state.concepts = Object.fromEntries(entries.map((c) => [c.topic.toLowerCase(), c]));
  state.updatedAt = Date.now();
  saveState(userId, state);
  return state;
}

export function readReaderMemory(userId: string): ReaderMemoryState {
  return loadState(userId);
}

export function readSharedLearningMemory(userId: string): LearningMemory {
  return readLearningMemory(userId);
}
