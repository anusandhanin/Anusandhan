/**
 * Smart Notes — per-note undo/redo history.
 *
 * The rich editor emits body snapshots to `push()`; the history tracks
 * up to N snapshots per note. Editor bindings decide when to snapshot
 * (typically on blur, on formatting commands, and every ~2s of typing).
 */

const MAX = 100;

type Stack = { past: string[]; future: string[]; current: string };
const stacks = new Map<string, Stack>();

function ensure(noteId: string, initial: string): Stack {
  let s = stacks.get(noteId);
  if (!s) { s = { past: [], future: [], current: initial }; stacks.set(noteId, s); }
  return s;
}

export function seedHistory(noteId: string, body: string): void {
  const s = ensure(noteId, body);
  s.current = body;
}

export function pushHistory(noteId: string, body: string): void {
  const s = ensure(noteId, body);
  if (s.current === body) return;
  s.past.push(s.current);
  if (s.past.length > MAX) s.past.shift();
  s.future.length = 0;
  s.current = body;
}

export function undoHistory(noteId: string): string | null {
  const s = stacks.get(noteId);
  if (!s || !s.past.length) return null;
  const prev = s.past.pop()!;
  s.future.push(s.current);
  s.current = prev;
  return prev;
}

export function redoHistory(noteId: string): string | null {
  const s = stacks.get(noteId);
  if (!s || !s.future.length) return null;
  const next = s.future.pop()!;
  s.past.push(s.current);
  s.current = next;
  return next;
}

export function canUndo(noteId: string): boolean { return (stacks.get(noteId)?.past.length ?? 0) > 0; }
export function canRedo(noteId: string): boolean { return (stacks.get(noteId)?.future.length ?? 0) > 0; }
export function _resetHistoryForTests(): void { stacks.clear(); }
