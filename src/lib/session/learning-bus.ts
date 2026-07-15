/**
 * Learning Bus — in-process pub/sub so a signal in one feature can
 * update others (Reader, Flashcards, Mind Map, Revision, Mock).
 * Thin wrapper; persistence lives in existing analytics tables.
 */
export type LearningEventName =
  | "weak_concept_detected"
  | "concept_mastered"
  | "mistake_clustered"
  | "session_completed"
  | "next_action_selected"
  | "confidence_illusion";

export interface LearningEvent<T = unknown> {
  name: LearningEventName;
  at: number;
  payload: T;
}

type Handler = (e: LearningEvent) => void;

const handlers = new Map<LearningEventName, Set<Handler>>();

export function subscribe(name: LearningEventName, fn: Handler): () => void {
  let set = handlers.get(name);
  if (!set) { set = new Set(); handlers.set(name, set); }
  set.add(fn);
  return () => set!.delete(fn);
}

export function publish<T>(name: LearningEventName, payload: T): void {
  const set = handlers.get(name);
  if (!set) return;
  const e: LearningEvent<T> = { name, at: Date.now(), payload };
  for (const fn of set) {
    try { fn(e as LearningEvent); } catch { /* isolate subscribers */ }
  }
}
