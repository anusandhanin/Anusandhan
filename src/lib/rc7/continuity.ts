/**
 * RC7 Continuity — a single per-user "where was I?" record used across
 * Home, Classroom, Raman, Exam Hub, Mock and Revision to make returning
 * to the app effortless.
 *
 * Additive: this does not replace WorkspaceHistory, ExperienceHistory,
 * or the mission engine. It reads/writes a small denormalised summary
 * on top of `cloud-kv` so any surface can hydrate the "Continue" row
 * without pulling every subsystem into memory.
 */
import { kvGet, kvSetDebounced } from "@/lib/persistence/cloud-kv";

export type ContinuityKind =
  | "chapter"
  | "conversation"
  | "mock"
  | "reader"
  | "studio"
  | "revision";

export interface ContinuityEntry {
  kind: ContinuityKind;
  /** Stable identifier (chapter id, conversation id, mock id, …). */
  id: string;
  /** Human title shown in the "Continue" row. */
  title: string;
  /** Optional secondary label ("Chapter 3", "Prelims Mock 12"). */
  subtitle?: string;
  /** Route to navigate to on click. */
  href: string;
  /** ISO timestamp. */
  updatedAt: string;
  /** Optional progress 0–1 for a subtle bar. */
  progress?: number;
}

export interface ContinuitySnapshot {
  entries: Partial<Record<ContinuityKind, ContinuityEntry>>;
  updatedAt: string;
}

const NS = "rc7";
const KEY = "continuity";

const empty = (): ContinuitySnapshot => ({ entries: {}, updatedAt: new Date().toISOString() });

export async function loadContinuity(userId: string): Promise<ContinuitySnapshot> {
  const snap = await kvGet<ContinuitySnapshot>({ userId, namespace: NS, key: KEY });
  return snap ?? empty();
}

/** Record a continuation point. Debounced write; safe to call from any surface. */
export function recordContinuity(userId: string, entry: ContinuityEntry): void {
  // Fire-and-forget read-modify-write. Losing a rare race here is fine —
  // the next recordContinuity call heals it.
  void loadContinuity(userId).then((snap) => {
    const next: ContinuitySnapshot = {
      entries: { ...snap.entries, [entry.kind]: entry },
      updatedAt: new Date().toISOString(),
    };
    kvSetDebounced({ userId, namespace: NS, key: KEY }, next, 400);
  });
}

/** Return the freshest continuation entry across all kinds. */
export function freshestEntry(snap: ContinuitySnapshot): ContinuityEntry | null {
  const list = Object.values(snap.entries).filter((e): e is ContinuityEntry => Boolean(e));
  if (!list.length) return null;
  return list.slice().sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
}
