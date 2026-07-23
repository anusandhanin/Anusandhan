/**
 * Reader Intelligence — contextual suggestion generator.
 *
 * Combines signals + concept candidates into short, quiet suggestions
 * shown inside the companion panel. Purely deterministic; never blocks
 * the reader. All returned items must be brief and non-interruptive.
 */

import type { ReaderSignals } from "./signals";
import type { ConceptCandidate } from "./concept-detector";

export type Suggestion = {
  id: string;
  headline: string;
  reason: string;
  action?: { label: string; kind: "revise" | "quiz" | "flashcards" | "ask" | "mindmap"; payload?: string };
};

export function buildSuggestions(
  chapter: string,
  s: ReaderSignals,
  concepts: ConceptCandidate[],
): Suggestion[] {
  const out: Suggestion[] = [];

  if (s.maxScrollPct > 0.6 && s.actions.flashcards === 0) {
    out.push({
      id: "fc-revise",
      headline: "Lock this in with flashcards",
      reason: "Students often revise this immediately after finishing a chapter.",
      action: { label: "Generate 5 flashcards", kind: "flashcards" },
    });
  }
  if (s.maxScrollPct > 0.75 && s.actions.quizzes === 0) {
    out.push({
      id: "qz-quick",
      headline: "Quick check before moving on?",
      reason: "3 questions to see what stuck from this section.",
      action: { label: "Start 3-question quiz", kind: "quiz" },
    });
  }
  const yearConcept = concepts.find((c) => c.kind === "year");
  if (yearConcept) {
    out.push({
      id: `pyq-${yearConcept.term}`,
      headline: `${yearConcept.term} appears in previous exams`,
      reason: "Dates like this show up in fact-based PYQs — worth pinning.",
      action: { label: "Ask Raman about this year", kind: "ask", payload: yearConcept.context },
    });
  }
  const law = concepts.find((c) => c.kind === "law" || c.kind === "theorem");
  if (law) {
    out.push({
      id: `mm-${law.term}`,
      headline: `Visualise ${law.term} as a mind map`,
      reason: "Laws and theorems retain better when seen as connected nodes.",
      action: { label: "Open mind map", kind: "mindmap" },
    });
  }
  const repeats = Object.entries(s.sectionsRepeated).filter(([, n]) => n >= 2);
  if (repeats.length) {
    out.push({
      id: "repeat-explain",
      headline: `You've re-read “${repeats[0][0]}” a few times`,
      reason: "Would a simpler explanation help?",
      action: { label: "Explain again", kind: "ask", payload: repeats[0][0] },
    });
  }
  if (s.visits >= 2) {
    out.push({
      id: "welcome-back",
      headline: "Welcome back — pick up where you left off",
      reason: `Last visited ${new Date(s.lastSeenAt).toLocaleString()}.`,
    });
  }
  return out.slice(0, 4);
}
