// Phase 25 — Session Behavior Tracker
// In-memory, per-tab observations of *how* a student is learning right now.
// Never persisted, never sent anywhere. Zero backend / prompt changes.

export type LearnerStyle =
  | "visual" | "formula" | "exam" | "concept" | "language" | "balanced";

type Counts = {
  answersInstant: number;   // < 6s
  answersSlow: number;      // > 30s
  answered: number;
  wrong: number;
  changed: number;          // switched answers (heuristic hook)
  explanationsOpened: number;
  exampleRequests: number;
  visualRequests: number;
  formulaRequests: number;
  simplerRequests: number;
  whyRequests: number;
  translateRequests: number;
  examRequests: number;
  hintsRequested: number;
};

const zero = (): Counts => ({
  answersInstant: 0, answersSlow: 0, answered: 0, wrong: 0, changed: 0,
  explanationsOpened: 0, exampleRequests: 0, visualRequests: 0,
  formulaRequests: 0, simplerRequests: 0, whyRequests: 0,
  translateRequests: 0, examRequests: 0, hintsRequested: 0,
});

let counts: Counts = zero();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export const sessionBehavior = {
  reset() { counts = zero(); notify(); },
  snapshot(): Counts { return { ...counts }; },
  subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  observeAnswer(elapsedMs: number, correct: boolean | null) {
    counts.answered++;
    if (elapsedMs > 0 && elapsedMs < 6000) counts.answersInstant++;
    if (elapsedMs > 30000) counts.answersSlow++;
    if (correct === false) counts.wrong++;
    notify();
  },
  observeAction(prompt: string) {
    const t = prompt.toLowerCase();
    if (/hint/.test(t)) counts.hintsRequested++;
    if (/example/.test(t)) counts.exampleRequests++;
    if (/diagram|visual|picture|image|figure/.test(t)) counts.visualRequests++;
    if (/formula|derive|derivation|variable|units?/.test(t)) counts.formulaRequests++;
    if (/simpler|easier|simplify|explain (?:this )?(?:more )?simply/.test(t)) counts.simplerRequests++;
    if (/^why\b|why (?:is|does|do|are)/.test(t)) counts.whyRequests++;
    if (/translate|in hindi|in english|simpler english/.test(t)) counts.translateRequests++;
    if (/pyq|previous year|exam|shortcut|jee|neet|upsc|gate|ssc|cat/.test(t)) counts.examRequests++;
    if (/where did i go wrong|why (?:was|is) my answer wrong/.test(t)) counts.explanationsOpened++;
    notify();
  },
  observeDisclosure(label: string) {
    if (/example/i.test(label)) counts.exampleRequests++;
    if (/mistake|deeper|deep dive/i.test(label)) counts.explanationsOpened++;
    if (/visual/i.test(label)) counts.visualRequests++;
    notify();
  },
  classify(): LearnerStyle {
    const c = counts;
    const scores: Record<LearnerStyle, number> = {
      visual: c.visualRequests * 2,
      formula: c.formulaRequests * 2,
      exam: c.examRequests * 2,
      concept: c.whyRequests * 2 + c.explanationsOpened,
      language: c.translateRequests * 2 + c.simplerRequests,
      balanced: 0,
    };
    let best: LearnerStyle = "balanced";
    let bestScore = 1; // require at least one signal
    (Object.keys(scores) as LearnerStyle[]).forEach((k) => {
      if (scores[k] > bestScore) { best = k; bestScore = scores[k]; }
    });
    return best;
  },
};

/** Optional per-tab exam hint. Written by whichever surface knows the exam. */
export function readExamHint(): string | null {
  if (typeof window === "undefined") return null;
  try { return window.localStorage.getItem("anusandhan:exam"); } catch { return null; }
}
