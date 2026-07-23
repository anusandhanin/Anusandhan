// Raman Mentor — Session Intelligence.
//
// Every study session should update knowledge, retention, confidence,
// revision priority, and future recommendations. Callers pass a
// lightweight session summary; we fan out to the underlying stores.

import { loadProfile, saveProfile, upsertConcept, recordSubjectActivity } from "./knowledge-profile";
import { recordSemantic } from "./semantic-memory";
import { recordMisconception } from "./misconceptions";
import { learnFromEngagement } from "./teaching-style";
import type { ExplanationStyle } from "./knowledge-profile";

export type ConceptOutcome = {
  title: string;
  subject?: string;
  chapter?: string;
  correct?: boolean | null;
  reviewed?: boolean;
  masteryDelta?: number;
};

export type SessionEvent = {
  subject?: string;
  minutes?: number;
  concepts?: ConceptOutcome[];
  misconceptions?: Array<{ belief: string; correction: string; concept?: string }>;
  engagedStyle?: { style: ExplanationStyle; engagement: number };
  postponed?: boolean;
  learned?: string[];        // concept titles the student acknowledged
  fuzzy?: string[];          // concept titles still unclear
  exampleClicked?: string[]; // concepts where an example landed
};

export type SessionResult = {
  conceptsTouched: number;
  masteryDelta: number;
  weakSurfaced: string[];
};

export function ingestSession(evt: SessionEvent): SessionResult {
  const p = loadProfile();
  const before = new Map(Object.entries(p.concepts).map(([k, v]) => [k, v.mastery]));

  if (evt.subject) {
    recordSubjectActivity({
      subject: evt.subject,
      minutes: evt.minutes,
      correct: evt.concepts?.filter((c) => c.correct === true).length ?? 0,
      attempts: evt.concepts?.filter((c) => c.correct != null).length ?? 0,
      postponed: evt.postponed,
    });
  }

  const touched = new Set<string>();
  for (const c of evt.concepts ?? []) {
    const rec = upsertConcept(c);
    touched.add(rec.id);
  }
  for (const title of evt.learned ?? []) {
    const rec = upsertConcept({ title, subject: evt.subject, masteryDelta: 0.05 });
    touched.add(rec.id);
    recordSemantic({ kind: "learned", summary: `Acknowledged: ${title}`, concept: title, subject: evt.subject });
  }
  for (const title of evt.fuzzy ?? []) {
    const rec = upsertConcept({ title, subject: evt.subject, masteryDelta: -0.05 });
    touched.add(rec.id);
    recordSemantic({ kind: "explanation-failed", summary: `Still fuzzy: ${title}`, concept: title, subject: evt.subject });
  }
  for (const title of evt.exampleClicked ?? []) {
    recordSemantic({ kind: "example-worked", summary: `Example clicked: ${title}`, concept: title, subject: evt.subject });
  }
  for (const m of evt.misconceptions ?? []) {
    recordMisconception({ ...m, subject: evt.subject });
  }
  if (evt.engagedStyle) learnFromEngagement(evt.engagedStyle.style, evt.engagedStyle.engagement);

  // Update totals
  const p2 = loadProfile();
  p2.totals.sessions += 1;
  p2.totals.minutes += evt.minutes ?? 0;
  saveProfile(p2);

  // Diff mastery
  let delta = 0;
  const weakSurfaced: string[] = [];
  for (const [k, c] of Object.entries(p2.concepts)) {
    const prev = before.get(k) ?? c.mastery;
    delta += c.mastery - prev;
    if (c.weak && !before.has(k)) weakSurfaced.push(c.title);
  }
  return { conceptsTouched: touched.size, masteryDelta: delta, weakSurfaced };
}
