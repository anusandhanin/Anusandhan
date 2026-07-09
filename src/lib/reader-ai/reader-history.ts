/**
 * Reader Conversation History.
 *
 * Per-note conversation persistence in localStorage. Keeps recent turns so
 * follow-ups have context. A future slice can move this to a backing table
 * without changing the public surface used by the Reader UI.
 */

import type { ReaderConversationTurn } from "./reader-ai-types";

const MAX_TURNS = 40;
const KEY = (userId: string, noteId: string) => `reader-ai-history:${userId}:${noteId}`;

function safeLocal(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch { return null; }
}

export function loadReaderHistory(userId: string, noteId: string): ReaderConversationTurn[] {
  const ls = safeLocal();
  if (!ls) return [];
  try {
    const raw = ls.getItem(KEY(userId, noteId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ReaderConversationTurn[];
    return Array.isArray(parsed) ? parsed.slice(-MAX_TURNS) : [];
  } catch { return []; }
}

export function saveReaderHistory(
  userId: string,
  noteId: string,
  turns: ReaderConversationTurn[],
): void {
  const ls = safeLocal();
  if (!ls) return;
  try {
    ls.setItem(KEY(userId, noteId), JSON.stringify(turns.slice(-MAX_TURNS)));
  } catch { /* quota — ignore */ }
}

export function appendReaderTurn(
  userId: string,
  noteId: string,
  turn: ReaderConversationTurn,
): ReaderConversationTurn[] {
  const next = [...loadReaderHistory(userId, noteId), turn].slice(-MAX_TURNS);
  saveReaderHistory(userId, noteId, next);
  return next;
}

export function clearReaderHistory(userId: string, noteId: string): void {
  const ls = safeLocal();
  if (!ls) return;
  try { ls.removeItem(KEY(userId, noteId)); } catch { /* ignore */ }
}
