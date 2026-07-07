// Slice 7 — client-side glue for PYQ-backed quizzes.
// Turns a buildPyqQuiz() response into the Quiz Studio's QuizPayload shape.

import type { QuizPayload, QuizQuestion, QuizSettings, Difficulty } from "@/lib/quiz-types";
import { DEFAULT_SETTINGS } from "@/lib/quiz-types";

type PickedFromServer = {
  id: string;
  stem: string;
  options: unknown;
  correct_answer: unknown;
  explanation: string | null;
  year: number | null;
  marks: number | null;
  difficulty: string;
  question_type: string;
  concept_id: string | null;
  chapter_id: string | null;
  topic_id: string | null;
};

function normDiff(d: string): Difficulty {
  if (d === "easy") return "easy";
  if (d === "hard") return "hard";
  if (d === "expert") return "expert";
  return "medium";
}

function toOptions(raw: unknown): string[] | undefined {
  if (Array.isArray(raw)) {
    return raw
      .map((o) => (typeof o === "string" ? o : (o as { text?: string })?.text ?? String(o)))
      .filter((s) => s.trim().length > 0);
  }
  if (raw && typeof raw === "object") {
    return Object.values(raw as Record<string, unknown>).map(String).filter(Boolean);
  }
  return undefined;
}

function mcqAnswer(raw: unknown, opts: string[] | undefined): string {
  if (opts) {
    if (typeof raw === "number" && opts[raw]) return opts[raw];
    if (raw && typeof raw === "object") {
      const idx = (raw as { index?: unknown }).index;
      if (typeof idx === "number" && opts[idx]) return opts[idx];
      const val = (raw as { value?: unknown }).value;
      if (typeof val === "string") return val;
    }
  }
  return String(raw ?? "");
}

/** Hydrate a PYQ pick list into runner-ready QuizQuestion[]. */
export function pyqPicksToQuizQuestions(picks: PickedFromServer[]): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  for (const q of picks) {
    const tags: string[] = [];
    if (q.year) tags.push(`PYQ ${q.year}`);
    if (q.concept_id) tags.push(`concept:${q.concept_id}`);
    const diff = normDiff(q.difficulty);
    const explanation = q.explanation ?? "";
    const base = { id: q.id, prompt: q.stem, explanation, difficulty: diff, tags } as const;

    if (q.question_type === "true_false") {
      const ans = String(q.correct_answer ?? "").toLowerCase();
      const value = ans === "true" || ans === "t" || ans === "1" ? "True" : "False";
      out.push({ ...base, kind: "tf", options: ["True", "False"], answer: value });
      continue;
    }

    if (q.question_type === "numerical") {
      const raw = q.correct_answer;
      const n = typeof raw === "number" ? raw : Number(
        raw && typeof raw === "object" ? (raw as { value?: unknown }).value : raw,
      );
      if (!Number.isFinite(n)) continue;
      out.push({ ...base, kind: "numerical", answer: n });
      continue;
    }

    if (q.question_type === "assertion_reason") {
      const val = String(q.correct_answer ?? "A").toUpperCase();
      const letter = (["A", "B", "C", "D", "E"].includes(val) ? val : "A") as "A" | "B" | "C" | "D" | "E";
      out.push({ ...base, kind: "ar", answer: letter });
      continue;
    }

    if (q.question_type === "fill_blank") {
      const raw = q.correct_answer;
      const arr = Array.isArray(raw) ? raw.map(String) : [String(raw ?? "")];
      out.push({ ...base, kind: "fib", answer: arr });
      continue;
    }

    if (q.question_type === "short" || q.question_type === "one_word") {
      out.push({ ...base, kind: "short", answer: String(q.correct_answer ?? "") });
      continue;
    }

    // MCQ default (mcq_single, mcq_multi/msq)
    const options = toOptions(q.options);
    if (!options || options.length < 2) continue;
    const answer = mcqAnswer(q.correct_answer, options);
    if (!answer) continue;
    out.push({ ...base, kind: "mcq", options, answer });
  }
  return out;
}

export function makePyqQuizSettings(overrides: Partial<QuizSettings> = {}): QuizSettings {
  return {
    ...DEFAULT_SETTINGS,
    source: { kind: "exam", label: "PYQ Intelligence" },
    formats: ["mcq", "tf", "numerical", "ar"],
    examStyle: "custom",
    shuffle: false,
    showHints: false,
    ...overrides,
  };
}

export function buildPyqQuizPayload(args: {
  title: string;
  questions: QuizQuestion[];
  settings?: Partial<QuizSettings>;
}): QuizPayload {
  return { title: args.title, questions: args.questions, settings: makePyqQuizSettings(args.settings) };
}
