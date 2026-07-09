/**
 * AI Notes — per-note generation history.
 *
 * Tracks accepted / rejected AI turns so the workspace can offer "undo AI",
 * regenerate with hints, and expose observability. Persisted in memory —
 * durable storage lands in a later slice.
 */

import type { AINoteAction } from "./ai-notes-tools";

export type AINoteTurn = {
  id: string;
  note_id: string;
  action: AINoteAction;
  prompt: string;
  output: string;
  accepted: boolean;
  edited: boolean;
  regenerated_from?: string;
  latency_ms: number;
  created_at: string;
};

const store = new Map<string, AINoteTurn[]>();

function keyOf(noteId: string): string { return noteId || "__scratch__"; }

export function recordAINoteTurn(turn: AINoteTurn): void {
  const list = store.get(keyOf(turn.note_id)) ?? [];
  list.push(turn);
  if (list.length > 50) list.shift();
  store.set(keyOf(turn.note_id), list);
}

export function getAINoteHistory(noteId: string): AINoteTurn[] {
  return [...(store.get(keyOf(noteId)) ?? [])];
}

export function lastAINoteTurn(noteId: string): AINoteTurn | null {
  const list = store.get(keyOf(noteId));
  return list && list.length ? list[list.length - 1] : null;
}

export function markAcceptance(noteId: string, turnId: string, accepted: boolean): void {
  const list = store.get(keyOf(noteId));
  if (!list) return;
  const turn = list.find((t) => t.id === turnId);
  if (turn) turn.accepted = accepted;
}

export function markEdited(noteId: string, turnId: string): void {
  const list = store.get(keyOf(noteId));
  if (!list) return;
  const turn = list.find((t) => t.id === turnId);
  if (turn) turn.edited = true;
}

export function _resetAINoteHistoryForTests(): void { store.clear(); }
