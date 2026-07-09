/**
 * Study Session Timeline — the ordered set of step kinds and helpers to
 * assemble a canonical AI-guided flow.
 */

export type StudyStepKind =
  | "warmup" | "reading" | "ai_explanation" | "notes"
  | "flashcards" | "practice" | "revision" | "reflection"
  | "summary" | "next_recommendation" | "break";

export type StudyStep = {
  id: string;
  kind: StudyStepKind;
  title: string;
  objective: string;
  estimated_minutes: number;
  concept_ids?: string[];
  ref?: { note_id?: string; chapter_id?: string; exam?: string };
  metadata?: Record<string, unknown>;
};

function id(k: StudyStepKind, i: number): string {
  return `${k}_${i}_${Math.random().toString(36).slice(2, 6)}`;
}

export function step(
  kind: StudyStepKind,
  title: string,
  objective: string,
  estimated_minutes: number,
  extras?: Partial<StudyStep>,
): StudyStep {
  return { id: id(kind, estimated_minutes), kind, title, objective, estimated_minutes, ...extras };
}

/** Canonical full-loop flow used as the default template. */
export function canonicalFlow(opts: {
  concept_ids?: string[]; note_id?: string; chapter_id?: string;
}): StudyStep[] {
  const c = opts.concept_ids;
  const ref = { note_id: opts.note_id, chapter_id: opts.chapter_id };
  return [
    step("warmup",              "Warm-up",              "Recall yesterday's key concepts",         3, { concept_ids: c }),
    step("reading",             "Reading",              "Read the target chapter deeply",         12, { concept_ids: c, ref }),
    step("ai_explanation",      "AI Explanation",       "Ask Raman to clarify the hard parts",     5, { concept_ids: c }),
    step("notes",               "Notes",                "Capture the essentials in your own words", 6, { ref }),
    step("flashcards",          "Flashcards",           "Generate cards from what you read",       4, { concept_ids: c }),
    step("practice",            "Practice",             "Apply the concepts with graded questions", 10, { concept_ids: c }),
    step("revision",            "Revision",             "Reinforce weak spots via spaced review",   6, { concept_ids: c }),
    step("reflection",          "Reflection",           "Rate confidence and note takeaways",       3),
    step("summary",             "Summary",              "Review a one-page recap",                  2),
    step("next_recommendation", "Next Recommendation",  "See what to study next",                   1),
  ];
}

export function totalMinutes(steps: StudyStep[]): number {
  return steps.reduce((s, x) => s + x.estimated_minutes, 0);
}
