// Raman Mentor — Semantic Conversation Memory.
//
// Instead of remembering messages, we remember what the student LEARNED
// from a conversation: concepts absorbed, misconceptions corrected,
// examples that worked, explanations that failed.

import { upsertConcept } from "./knowledge-profile";

const KEY = "anusandhan.raman.mentor.semantic.v1";

export type SemanticKind =
  | "learned"          // student acknowledged understanding
  | "misconception"    // Raman corrected a wrong belief
  | "example-worked"   // student engaged positively with an example
  | "explanation-failed" // student was confused / asked again
  | "clarified"        // follow-up cleared a gap
  | "revised";         // student re-visited the concept

export type SemanticNote = {
  id: string;
  kind: SemanticKind;
  summary: string;         // short, human-readable takeaway
  concept?: string;        // concept title if identified
  subject?: string;
  chapter?: string;
  threadId?: string;
  messageId?: string;
  createdAt: number;
};

function read(): SemanticNote[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(window.localStorage.getItem(KEY) || "[]") as SemanticNote[]; }
  catch { return []; }
}
function write(v: SemanticNote[]) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY, JSON.stringify(v.slice(0, 500))); } catch { /* ignore */ }
}

export function recordSemantic(note: Omit<SemanticNote, "id" | "createdAt">): SemanticNote {
  const next: SemanticNote = {
    ...note,
    id: `sem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  };
  write([next, ...read()]);
  // Mirror into knowledge profile so mastery stays in sync.
  if (note.concept) {
    const delta =
      note.kind === "learned" || note.kind === "clarified" ? 0.05 :
      note.kind === "revised" ? 0.03 :
      note.kind === "example-worked" ? 0.04 :
      note.kind === "explanation-failed" ? -0.05 :
      note.kind === "misconception" ? -0.06 : 0;
    upsertConcept({
      title: note.concept,
      subject: note.subject,
      chapter: note.chapter,
      masteryDelta: delta,
      reviewed: note.kind === "revised",
    });
  }
  return next;
}

export function listSemantic(filter?: Partial<Pick<SemanticNote, "concept" | "subject" | "kind">>): SemanticNote[] {
  const list = read();
  return list.filter((n) => {
    if (filter?.concept && n.concept?.toLowerCase() !== filter.concept.toLowerCase()) return false;
    if (filter?.subject && n.subject?.toLowerCase() !== filter.subject.toLowerCase()) return false;
    if (filter?.kind && n.kind !== filter.kind) return false;
    return true;
  });
}

/** Compact, prompt-ready summary of what the student has learned recently. */
export function summarizeRecent(limit = 8): string[] {
  return listSemantic().slice(0, limit).map((n) => {
    const tag =
      n.kind === "misconception" ? "corrected" :
      n.kind === "example-worked" ? "clicked with example" :
      n.kind === "explanation-failed" ? "still fuzzy on" :
      n.kind === "revised" ? "revised" :
      n.kind === "clarified" ? "clarified" : "learned";
    const label = n.concept ? `${tag} ${n.concept}` : `${tag}: ${n.summary}`;
    return label;
  });
}

export function resetSemantic() {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}
