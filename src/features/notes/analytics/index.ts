/**
 * Analytics events emitted from Notes. Names are stable so dashboards
 * and downstream ML can rely on them.
 */

export type NotesEvent =
  | { type: "note.created"; noteType: string }
  | { type: "note.opened"; noteId: string; mode: string }
  | { type: "note.edited"; noteId: string; blockKind: string; ms: number }
  | { type: "note.revision.viewed"; noteId: string }
  | { type: "note.mastery.updated"; noteId: string; averageScore: number }
  | { type: "note.coverage.updated"; noteId: string; coveragePct: number }
  | { type: "note.knowledge-gap"; noteId: string; concept: string }
  | { type: "note.streak"; days: number }
  | { type: "note.completion"; noteId: string; percentComplete: number }
  | { type: "note.export"; noteId: string; format: string; ms: number }
  | { type: "note.raman.action"; noteId: string; actionId: string; ms: number };

export type Transport = (event: NotesEvent) => void;

let transport: Transport = () => { /* no-op */ };

export function setNotesAnalyticsTransport(t: Transport): void {
  transport = t;
}

export function track(event: NotesEvent): void {
  try { transport(event); } catch { /* analytics never throw */ }
}
