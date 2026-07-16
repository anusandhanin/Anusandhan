/**
 * RC6 — Cross-feature intelligence bus.
 *
 * A tiny in-process publisher every module can emit to when a
 * user action in one feature should influence another. Deliberately
 * decoupled from React and storage: subscribers implement the
 * actual side-effects (mastery refresh, revision task creation,
 * planner adaptation, Raman memory) using whichever store they own.
 */

export type CrossFeatureEventName =
  | "flashcard.reviewed"
  | "mock.mistake_logged"
  | "reader.highlight_saved"
  | "note.created"
  | "note.updated"
  | "quiz.completed"
  | "pyq.attempted"
  | "revision.completed"
  | "planner.completed"
  | "raman.conversation_ended";

export type CrossFeatureEvent<T = unknown> = {
  name: CrossFeatureEventName;
  userId: string;
  at: string;
  payload: T;
};

type Handler = (e: CrossFeatureEvent) => void;

const handlers = new Map<CrossFeatureEventName, Set<Handler>>();

export function onCrossFeature(name: CrossFeatureEventName, fn: Handler): () => void {
  if (!handlers.has(name)) handlers.set(name, new Set());
  handlers.get(name)!.add(fn);
  return () => handlers.get(name)?.delete(fn);
}

export function emitCrossFeature<T>(event: Omit<CrossFeatureEvent<T>, "at"> & { at?: string }): void {
  const full: CrossFeatureEvent = {
    ...event,
    at: event.at ?? new Date().toISOString(),
  };
  const set = handlers.get(full.name);
  if (!set) return;
  set.forEach((h) => { try { h(full); } catch { /* isolate */ } });
}

export function _resetCrossFeatureForTests(): void { handlers.clear(); }
