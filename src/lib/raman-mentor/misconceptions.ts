// Raman Mentor — Misconception tracker.
//
// When Raman corrects a wrong belief, remember the correction so
// future answers can reference it ("last time you thought X — remember
// the correction is Y").

import { loadProfile, saveProfile, conceptKey } from "./knowledge-profile";
import type { MisconceptionRecord } from "./knowledge-profile";
import { recordSemantic } from "./semantic-memory";

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function fingerprint(belief: string, concept?: string): string {
  const c = concept ? normalize(concept) : "";
  return `${c}::${normalize(belief).slice(0, 80)}`;
}

export function recordMisconception(input: {
  belief: string;
  correction: string;
  concept?: string;
  subject?: string;
  chapter?: string;
  threadId?: string;
  messageId?: string;
}): MisconceptionRecord {
  const p = loadProfile();
  const id = fingerprint(input.belief, input.concept);
  const now = Date.now();
  const existing = p.misconceptions[id];
  const next: MisconceptionRecord = {
    id,
    conceptId: input.concept ? conceptKey(input.concept, input.subject) : existing?.conceptId,
    belief: input.belief.trim(),
    correction: input.correction.trim(),
    subject: input.subject ?? existing?.subject,
    chapter: input.chapter ?? existing?.chapter,
    occurrences: (existing?.occurrences ?? 0) + 1,
    lastSeenAt: now,
    resolved: false,
  };
  p.misconceptions[id] = next;
  saveProfile(p);
  recordSemantic({
    kind: "misconception",
    summary: `${input.belief} → ${input.correction}`,
    concept: input.concept,
    subject: input.subject,
    chapter: input.chapter,
    threadId: input.threadId,
    messageId: input.messageId,
  });
  return next;
}

export function markResolved(id: string) {
  const p = loadProfile();
  const m = p.misconceptions[id];
  if (!m) return;
  m.resolved = true;
  saveProfile(p);
}

/** Look up unresolved misconceptions that overlap with the current question. */
export function relevantMisconceptions(query: string, concept?: string, subject?: string): MisconceptionRecord[] {
  const q = normalize(query);
  const cid = concept ? conceptKey(concept, subject) : null;
  return Object.values(loadProfile().misconceptions)
    .filter((m) => !m.resolved)
    .filter((m) => {
      if (cid && m.conceptId === cid) return true;
      if (m.subject && subject && normalize(m.subject) === normalize(subject)) {
        const belief = normalize(m.belief);
        return q.includes(belief.slice(0, 20)) || belief.includes(q.slice(0, 20));
      }
      const belief = normalize(m.belief);
      return belief.includes(q.slice(0, 30)) || q.includes(belief.slice(0, 30));
    })
    .sort((a, b) => b.occurrences - a.occurrences || b.lastSeenAt - a.lastSeenAt)
    .slice(0, 3);
}

export function repeatedMisconceptions(minOccurrences = 2): MisconceptionRecord[] {
  return Object.values(loadProfile().misconceptions)
    .filter((m) => !m.resolved && m.occurrences >= minOccurrences)
    .sort((a, b) => b.occurrences - a.occurrences);
}
