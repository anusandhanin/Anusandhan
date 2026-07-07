// Slice 6 — client-side glue for PYQ-backed mock papers.
// Converts a buildPyqPaper() response into the local MockTest shape that
// the Studio's runner/results view already understands. Keeps the Studio's
// storage model unchanged; only the source of questions changes.

import type {
  MockTest, MockQuestion, QType, ExamType, TestMode, Difficulty,
} from "@/lib/mock-tests";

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
  subject_id: string | null;
  exam_id: string;
};

const TYPE_MAP: Record<string, QType> = {
  mcq_single: "mcq_single",
  mcq_multi: "mcq_multi",
  msq: "mcq_multi",
  numerical: "numerical",
  true_false: "true_false",
  fill_blank: "fill_blank",
  assertion_reason: "assertion_reason",
  match: "match",
  case_study: "case_study",
  passage: "passage",
  short: "short",
  long: "long",
  one_word: "one_word",
};

function normDiff(d: string): "easy" | "medium" | "hard" {
  if (d === "easy") return "easy";
  if (d === "hard" || d === "expert") return "hard";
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

function toAnswer(raw: unknown, options: string[] | undefined, type: QType): string | string[] | number {
  if (type === "numerical") {
    const n = typeof raw === "number" ? raw : Number(
      typeof raw === "object" && raw ? (raw as { value?: unknown }).value : raw,
    );
    return Number.isFinite(n) ? n : 0;
  }
  if (type === "mcq_multi") {
    if (Array.isArray(raw)) {
      return raw.map((v) => {
        if (typeof v === "number" && options?.[v]) return options[v];
        return String(v);
      });
    }
    return [];
  }
  if (options && typeof raw === "number" && options[raw]) return options[raw];
  if (options && raw && typeof raw === "object") {
    const idx = (raw as { index?: unknown }).index;
    if (typeof idx === "number" && options[idx]) return options[idx];
  }
  return String(raw ?? "");
}

/** Build a MockQuestion array from raw PYQ selections. */
export function pyqQuestionsToMock(
  picks: PickedFromServer[],
  args: { marksPerQuestionFallback: number; negativeMarking: number; seconds: number },
): MockQuestion[] {
  const out: MockQuestion[] = [];
  for (const q of picks) {
    const type = TYPE_MAP[q.question_type] ?? "mcq_single";
    const options = toOptions(q.options);
    const answer = toAnswer(q.correct_answer, options, type);
    // Skip if the question is unusable in the runner (e.g. MCQ without options).
    if ((type === "mcq_single" || type === "mcq_multi" || type === "true_false") && (!options || options.length < 2)) continue;
    if (type === "mcq_multi" && (!Array.isArray(answer) || answer.length === 0)) continue;
    if (type !== "numerical" && type !== "mcq_multi" && !answer) continue;
    out.push({
      id: q.id,
      type,
      prompt: q.stem,
      options,
      answer,
      explanation: q.explanation ?? "",
      difficulty: normDiff(q.difficulty),
      marks: q.marks ?? args.marksPerQuestionFallback,
      negative: args.negativeMarking,
      estimatedSeconds: args.seconds,
      topic: q.topic_id ?? undefined,
      chapter: q.chapter_id ?? undefined,
      subject: q.subject_id ?? undefined,
    });
  }
  return out;
}

/** Assemble a full MockTest object from a PYQ paper. */
export function assemblePyqMockTest(args: {
  title: string;
  exam: ExamType;
  subject?: string;
  chapters?: string[];
  mode: TestMode;
  difficulty: Difficulty;
  durationMinutes: number;
  marksPerQuestion: number;
  negativeMarking: number;
  language: string;
  questions: MockQuestion[];
}): MockTest {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    title: args.title,
    exam: args.exam,
    source: "topic",
    sourceLabel: args.subject ?? "PYQ Blueprint",
    subject: args.subject,
    chapters: args.chapters,
    language: args.language,
    mode: args.mode,
    difficulty: args.difficulty,
    durationMinutes: args.durationMinutes,
    marksPerQuestion: args.marksPerQuestion,
    negativeMarking: args.negativeMarking,
    randomizeQuestions: false,
    randomizeOptions: false,
    questions: args.questions,
    sections: [{
      id: crypto.randomUUID(),
      name: "Full Paper (PYQ Blueprint)",
      questionIds: args.questions.map((q) => q.id),
    }],
    folderId: null,
    createdAt: now,
    updatedAt: now,
  };
}
