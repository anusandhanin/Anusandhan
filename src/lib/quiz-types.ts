// Shared types for Phase 5 Quiz Generator.
// Persisted inside `ai_generated_quizzes.questions` and `.settings` JSON blobs.

export type QuestionKind =
  | "mcq"
  | "tf"
  | "fib"
  | "short"
  | "ar"
  | "match"
  | "numerical"
  | "case";

export type Difficulty = "easy" | "medium" | "hard" | "expert";

export type ExamPreset =
  | "custom"
  | "neet"
  | "jee_main"
  | "jee_advanced"
  | "upsc_prelims"
  | "gate"
  | "cbse"
  | "ielts";

export type SourceKind =
  | "topic"
  | "text"
  | "notes"
  | "chapter"
  | "pdf"
  | "exam";

export type SourceRef = {
  kind: SourceKind;
  label: string;
  // Free-form payload; renderer decides.
  topic?: string;
  text?: string;
  noteId?: string;
  noteTitle?: string;
  pdfId?: string;
  pdfTitle?: string;
  chapterTitle?: string;
  pageStart?: number;
  pageEnd?: number;
  exam?: ExamPreset;
  subject?: string;
};

export type QuizSettings = {
  source: SourceRef;
  formats: QuestionKind[];
  count: number;
  difficulty: Difficulty;
  language: "en" | "hi" | "bilingual";
  syllabusCoverage: number; // 0..1
  examStyle: ExamPreset;
  perQuestionSeconds: number; // 0 = off
  totalTimerSeconds: number; // 0 = off
  shuffle: boolean;
  negativeMarking: number; // e.g. 0.25
  showHints: boolean;
};

export type MatchPair = { left: string; right: string };
export type AssertionReason = {
  assertion: string;
  reason: string;
  // 'A' both true & explains; 'B' both true, doesn't explain; 'C' A true R false; 'D' A false; 'E' both false
  correct: "A" | "B" | "C" | "D" | "E";
};

export type SubQuestion = Omit<QuizQuestion, "sub_questions" | "passage">;

export type QuizQuestion = {
  id: string;
  kind: QuestionKind;
  prompt: string;
  options?: string[]; // mcq (4), tf (["True","False"])
  answer?: string | string[] | number | AssertionReason["correct"];
  tolerance?: number; // numerical
  pairs?: MatchPair[]; // match
  passage?: string; // case-based
  sub_questions?: SubQuestion[]; // case-based
  ar?: AssertionReason; // assertion-reason full data
  explanation: string;
  difficulty: Difficulty;
  tags: string[];
  hint?: string;
  source_ref?: { page?: number; chapterTitle?: string | null; snippet?: string };
};

export type QuizPayload = {
  title: string;
  questions: QuizQuestion[];
  settings: QuizSettings;
};

export type UserAnswer =
  | { kind: "mcq" | "tf" | "ar"; value: string | number | null }
  | { kind: "fib"; value: string[] }
  | { kind: "short"; value: string }
  | { kind: "numerical"; value: number | null }
  | { kind: "match"; value: Record<string, string> } // left -> right
  | { kind: "case"; value: Record<string, UserAnswer> }; // subId -> answer

export type GradedQuestion = {
  id: string;
  correct: boolean;
  partial?: number; // 0..1
  awarded: number; // marks awarded (can be negative)
  max: number;
};

export const DEFAULT_SETTINGS: QuizSettings = {
  source: { kind: "topic", label: "Untitled", topic: "" },
  formats: ["mcq", "tf"],
  count: 10,
  difficulty: "medium",
  language: "en",
  syllabusCoverage: 1,
  examStyle: "custom",
  perQuestionSeconds: 0,
  totalTimerSeconds: 0,
  shuffle: true,
  negativeMarking: 0,
  showHints: false,
};

export const FORMAT_LABELS: Record<QuestionKind, string> = {
  mcq: "MCQ",
  tf: "True / False",
  fib: "Fill the blank",
  short: "Short answer",
  ar: "Assertion–Reason",
  match: "Match the following",
  numerical: "Numerical",
  case: "Case-based",
};

export const EXAM_PRESETS: Record<ExamPreset, { label: string; defaults?: Partial<QuizSettings> }> = {
  custom: { label: "Custom" },
  neet: { label: "NEET", defaults: { formats: ["mcq", "ar"], count: 15, negativeMarking: 0.25, difficulty: "hard" } },
  jee_main: { label: "JEE Main", defaults: { formats: ["mcq", "numerical"], count: 15, negativeMarking: 0.25, difficulty: "hard" } },
  jee_advanced: { label: "JEE Advanced", defaults: { formats: ["mcq", "numerical", "match"], count: 12, difficulty: "expert" } },
  upsc_prelims: { label: "UPSC Prelims", defaults: { formats: ["mcq", "ar"], count: 20, negativeMarking: 0.33 } },
  gate: { label: "GATE", defaults: { formats: ["mcq", "numerical"], count: 15, difficulty: "hard" } },
  cbse: { label: "CBSE Board", defaults: { formats: ["mcq", "short", "case"], count: 12, difficulty: "medium" } },
  ielts: { label: "IELTS", defaults: { formats: ["mcq", "tf", "fib"], count: 15, language: "en" } },
};
