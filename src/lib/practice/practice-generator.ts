/**
 * Practice Generator.
 *
 * Generates practice questions grounded in the given PracticeContext.
 * Delegates the LLM call to an injected `AIQuestionGenerator` — this
 * module never talks to a provider directly. The default fallback is a
 * deterministic template-based generator so the workspace stays
 * functional without AI credits and tests remain reproducible.
 */

import type { PracticeContext } from "./practice-context";
import { publishPracticeEvent, PRACTICE_EVENTS } from "./practice-events";

export type QuestionType =
  | "mcq" | "msq" | "subjective" | "numerical"
  | "assertion_reason" | "match_following" | "fill_blanks"
  | "true_false" | "case_study" | "diagram" | "formula" | "code";

export type DifficultyLevel = "easy" | "medium" | "hard" | "expert";

export type QuestionOption = { id: string; text: string; is_correct?: boolean };

export type PracticeQuestion = {
  id: string;
  type: QuestionType;
  difficulty: DifficultyLevel;
  prompt: string;
  options?: QuestionOption[];
  answer?: string | string[] | number;
  hints: string[];
  solution: {
    steps: string[];
    alternatives?: string[];
    common_mistakes?: string[];
    related_concepts?: string[];
  };
  linked: {
    note_id?: string;
    chapter_id?: string | null;
    reader_paragraph?: number | null;
    flashcard_ids?: string[];
    concept_ids?: string[];
  };
  metadata: {
    generator: "ai" | "template";
    source: string;
    grounding_ref?: string;
    correlation_id: string;
    created_at: string;
  };
};

export type GenerateRequest = {
  context: PracticeContext;
  types: QuestionType[];
  difficulty: DifficultyLevel;
  count: number;
};

export type AIQuestionGenerator = (
  req: GenerateRequest,
) => Promise<PracticeQuestion[]>;

let aiGen: AIQuestionGenerator | null = null;

export function configurePracticeAIGenerator(fn: AIQuestionGenerator | null): void {
  aiGen = fn;
}

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function templateQuestion(
  ctx: PracticeContext, type: QuestionType, difficulty: DifficultyLevel,
): PracticeQuestion {
  const topic = ctx.topic ?? "this concept";
  const base: PracticeQuestion = {
    id: genId("q"),
    type,
    difficulty,
    prompt: `Explain a key aspect of ${topic}.`,
    hints: [
      `Recall the definition of ${topic}.`,
      `Consider the context: ${ctx.selection?.quote ?? topic}.`,
      `Link to related concept: ${ctx.concept_ids[0] ?? topic}.`,
    ],
    solution: {
      steps: [
        `Identify what ${topic} is asking.`,
        `Apply the relevant rule / definition.`,
        `Verify against the source paragraph.`,
      ],
      related_concepts: ctx.concept_ids.slice(0, 3),
    },
    linked: {
      note_id: ctx.note_id,
      chapter_id: ctx.chapter_id,
      reader_paragraph: ctx.selection?.paragraph_index ?? null,
      concept_ids: ctx.concept_ids.slice(0, 3),
    },
    metadata: {
      generator: "template",
      source: ctx.sources.join(","),
      grounding_ref: ctx.grounding_ref,
      correlation_id: ctx.correlation_id,
      created_at: new Date().toISOString(),
    },
  };
  if (type === "mcq" || type === "msq") {
    base.options = [
      { id: "a", text: `Correct interpretation of ${topic}`, is_correct: true },
      { id: "b", text: `Common misconception about ${topic}` },
      { id: "c", text: `Unrelated fact` },
      { id: "d", text: `Partial truth about ${topic}` },
    ];
    base.answer = type === "mcq" ? "a" : ["a"];
  } else if (type === "true_false") {
    base.options = [
      { id: "t", text: "True", is_correct: true },
      { id: "f", text: "False" },
    ];
    base.answer = "t";
  } else if (type === "numerical") {
    base.answer = 0;
  }
  return base;
}

export async function generateQuestions(
  req: GenerateRequest,
): Promise<PracticeQuestion[]> {
  if (!req.context.sources.length) {
    throw new Error("practice-generator: refusing to generate without grounding sources");
  }
  let questions: PracticeQuestion[];
  if (aiGen) {
    try {
      questions = await aiGen(req);
    } catch {
      questions = fallback(req);
    }
  } else {
    questions = fallback(req);
  }
  for (const q of questions) {
    publishPracticeEvent({
      user_id: req.context.user_id,
      name: PRACTICE_EVENTS.QuestionGenerated,
      correlation_id: req.context.correlation_id,
      payload: { question_id: q.id, type: q.type, difficulty: q.difficulty },
    });
  }
  return questions;
}

function fallback(req: GenerateRequest): PracticeQuestion[] {
  const out: PracticeQuestion[] = [];
  const types = req.types.length ? req.types : (["mcq"] as QuestionType[]);
  for (let i = 0; i < Math.max(1, req.count); i++) {
    out.push(templateQuestion(req.context, types[i % types.length], req.difficulty));
  }
  return out;
}
