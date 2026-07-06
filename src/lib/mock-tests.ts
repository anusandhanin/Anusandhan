// AI Mock Test Studio — client-side store (localStorage).
// Placeholder AI architecture; GPT-5.5 Responses API can plug in later
// by replacing `generateMockTest()` without touching UI.

export type ExamType =
  | "cbse" | "icse" | "state_board"
  | "jee_main" | "jee_advanced" | "neet" | "cuet"
  | "upsc" | "ssc" | "gate" | "cat" | "clat"
  | "bank" | "railway" | "state_psc" | "police" | "teaching"
  | "custom";

export type QType =
  | "mcq_single" | "mcq_multi" | "true_false" | "fill_blank"
  | "assertion_reason" | "match" | "case_study" | "passage"
  | "numerical" | "diagram" | "image" | "short" | "long" | "one_word";

export type SourceKind =
  | "topic" | "chapter" | "subject" | "ai_notes" | "pdf" | "image"
  | "flashcards" | "mindmap" | "infographic" | "raman_chat"
  | "previous_quiz" | "previous_mock" | "entire_subject" | "multi_chapter";

export type Difficulty = "easy" | "medium" | "hard" | "mixed";
export type TestMode = "practice" | "exam" | "section" | "topic";

export const EXAM_TEMPLATES: { id: ExamType; label: string; group: string; icon: string }[] = [
  { id: "cbse",          label: "CBSE",          group: "School",       icon: "🏫" },
  { id: "icse",          label: "ICSE",          group: "School",       icon: "🏫" },
  { id: "state_board",   label: "State Board",   group: "School",       icon: "🏫" },
  { id: "jee_main",      label: "JEE Main",      group: "Competitive",  icon: "🧪" },
  { id: "jee_advanced",  label: "JEE Advanced",  group: "Competitive",  icon: "🧪" },
  { id: "neet",          label: "NEET",          group: "Competitive",  icon: "🩺" },
  { id: "cuet",          label: "CUET",          group: "Competitive",  icon: "🎓" },
  { id: "upsc",          label: "UPSC",          group: "Government",   icon: "🏛" },
  { id: "ssc",           label: "SSC",           group: "Government",   icon: "📋" },
  { id: "gate",          label: "GATE",          group: "Competitive",  icon: "⚙️" },
  { id: "cat",           label: "CAT",           group: "Management",   icon: "📈" },
  { id: "clat",          label: "CLAT",          group: "Law",          icon: "⚖️" },
  { id: "bank",          label: "Bank Exams",    group: "Government",   icon: "🏦" },
  { id: "railway",       label: "Railway",       group: "Government",   icon: "🚆" },
  { id: "state_psc",     label: "State PSC",     group: "Government",   icon: "🏛" },
  { id: "police",        label: "Police",        group: "Government",   icon: "🚓" },
  { id: "teaching",      label: "Teaching",      group: "Government",   icon: "🧑‍🏫" },
  { id: "custom",        label: "Custom",        group: "Other",        icon: "✨" },
];

export const QTYPE_META: Record<QType, { label: string; short: string }> = {
  mcq_single:       { label: "Single Correct MCQ",   short: "MCQ" },
  mcq_multi:        { label: "Multiple Correct MCQ", short: "Multi" },
  true_false:       { label: "True / False",         short: "T/F" },
  fill_blank:       { label: "Fill in the Blank",    short: "Fill" },
  assertion_reason: { label: "Assertion & Reason",   short: "A&R" },
  match:            { label: "Match the Following",  short: "Match" },
  case_study:       { label: "Case Study",           short: "Case" },
  passage:          { label: "Passage Based",        short: "Passage" },
  numerical:        { label: "Numerical",            short: "Num" },
  diagram:          { label: "Diagram Based",        short: "Diagram" },
  image:            { label: "Image Based",          short: "Image" },
  short:            { label: "Short Answer",         short: "Short" },
  long:             { label: "Long Answer",          short: "Long" },
  one_word:         { label: "One Word Answer",      short: "Word" },
};

export interface MockQuestion {
  id: string;
  type: QType;
  prompt: string;
  options?: string[];
  pairs?: { left: string; right: string }[];
  answer: string | string[] | number;
  explanation: string;
  topic?: string;
  chapter?: string;
  subject?: string;
  difficulty: "easy" | "medium" | "hard";
  marks: number;
  negative: number;
  estimatedSeconds: number;
  imageUrl?: string;
}

export interface MockSection {
  id: string;
  name: string;
  questionIds: string[];
}

export interface MockTest {
  id: string;
  title: string;
  exam: ExamType;
  source: SourceKind;
  sourceLabel?: string;
  subject?: string;
  chapters?: string[];
  language: string;
  mode: TestMode;
  difficulty: Difficulty;
  durationMinutes: number;
  marksPerQuestion: number;
  negativeMarking: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  questions: MockQuestion[];
  sections: MockSection[];
  folderId: string | null;
  pinned?: boolean;
  archived?: boolean;
  scheduledAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface MockFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface MockAnswerState {
  selected?: string | string[] | number;
  text?: string;
  marked?: boolean;
  visited?: boolean;
  timeSpentMs?: number;
  bookmarked?: boolean;
  note?: string;
  confidence?: "low" | "med" | "high";
}

export interface MockAttempt {
  id: string;
  testId: string;
  startedAt: number;
  submittedAt?: number;
  durationUsedSec: number;
  answers: Record<string, MockAnswerState>;
  currentIndex: number;
  status: "in_progress" | "submitted";
  // computed at submission
  score?: number;
  maxScore?: number;
  correct?: number;
  wrong?: number;
  skipped?: number;
  negative?: number;
  accuracy?: number;
}

const LS_TESTS = "anusandhan.mocktests.v1";
const LS_FOL = "anusandhan.mocktests.folders.v1";
const LS_ATT = "anusandhan.mocktests.attempts.v1";
const LS_CONT = "anusandhan.mocktests.continue.v1";

const safeParse = <T,>(k: string, fb: T): T => {
  if (typeof window === "undefined") return fb;
  try { return JSON.parse(localStorage.getItem(k) || "null") ?? fb; } catch { return fb; }
};
const save = (k: string, v: unknown) => {
  if (typeof window === "undefined") return;
  localStorage.setItem(k, JSON.stringify(v));
};

export const loadTests = () => safeParse<MockTest[]>(LS_TESTS, []);
export const saveTests = (t: MockTest[]) => save(LS_TESTS, t);
export const loadFolders = () => safeParse<MockFolder[]>(LS_FOL, []);
export const saveFolders = (f: MockFolder[]) => save(LS_FOL, f);
export const loadAttempts = () => safeParse<MockAttempt[]>(LS_ATT, []);
export const saveAttempts = (a: MockAttempt[]) => save(LS_ATT, a);
export const loadContinue = () => safeParse<string | null>(LS_CONT, null);
export const saveContinue = (id: string | null) => save(LS_CONT, id);

export interface CreateMockParams {
  title: string;
  exam: ExamType;
  source: SourceKind;
  sourceLabel?: string;
  subject?: string;
  chapters?: string[];
  language: string;
  mode: TestMode;
  difficulty: Difficulty;
  count: number;
  durationMinutes: number;
  marksPerQuestion: number;
  negativeMarking: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  types: QType[];
  scheduledAt?: number | null;
}

// Placeholder generator. Replace internals with a server fn calling
// GPT-5.5 Responses API — keep the return shape identical.
export function generateMockTest(p: CreateMockParams): MockTest {
  const now = Date.now();
  const types = p.types.length ? p.types : ["mcq_single"];
  const diffs: ("easy" | "medium" | "hard")[] =
    p.difficulty === "mixed" ? ["easy", "medium", "hard"] : [p.difficulty];

  const questions: MockQuestion[] = Array.from({ length: p.count }, (_, i) => {
    const type = types[i % types.length] as QType;
    const difficulty = diffs[i % diffs.length];
    return buildPlaceholderQuestion(i + 1, type, difficulty, p);
  });

  const sections: MockSection[] =
    p.mode === "section"
      ? chunk(questions, Math.max(5, Math.ceil(questions.length / 3))).map((qs, i) => ({
          id: crypto.randomUUID(),
          name: `Section ${String.fromCharCode(65 + i)}`,
          questionIds: qs.map((q) => q.id),
        }))
      : [{ id: crypto.randomUUID(), name: "Full Paper", questionIds: questions.map((q) => q.id) }];

  return {
    id: crypto.randomUUID(),
    title: p.title.trim() || `${EXAM_TEMPLATES.find((e) => e.id === p.exam)?.label} Mock`,
    exam: p.exam,
    source: p.source,
    sourceLabel: p.sourceLabel,
    subject: p.subject,
    chapters: p.chapters,
    language: p.language,
    mode: p.mode,
    difficulty: p.difficulty,
    durationMinutes: p.durationMinutes,
    marksPerQuestion: p.marksPerQuestion,
    negativeMarking: p.negativeMarking,
    randomizeQuestions: p.randomizeQuestions,
    randomizeOptions: p.randomizeOptions,
    questions,
    sections,
    folderId: null,
    scheduledAt: p.scheduledAt ?? null,
    createdAt: now,
    updatedAt: now,
  };
}

function chunk<T>(arr: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

function buildPlaceholderQuestion(
  n: number,
  type: QType,
  difficulty: "easy" | "medium" | "hard",
  p: CreateMockParams
): MockQuestion {
  // Neutral scaffold used only until AI hydration fills it in.
  // Deliberately contains NO "Option A/B" style placeholder text.
  const subj = p.subject || p.sourceLabel || "General";
  return {
    id: crypto.randomUUID(),
    type,
    topic: subj,
    chapter: p.chapters?.[0],
    subject: subj,
    difficulty,
    marks: p.marksPerQuestion,
    negative: p.negativeMarking,
    estimatedSeconds: difficulty === "hard" ? 120 : difficulty === "medium" ? 75 : 45,
    prompt: `Generating question ${n}…`,
    explanation: "",
    ...(type === "true_false"
      ? { options: ["True", "False"], answer: "True" }
      : ["mcq_single", "mcq_multi", "assertion_reason", "case_study", "passage", "diagram", "image"].includes(type)
        ? { options: [], answer: "" }
        : type === "match"
          ? { pairs: [], answer: [] }
          : type === "numerical"
            ? { answer: 0 }
            : { answer: "" }),
  };
}

/** Hydrate a scaffold question with real AI content. Returns null if the
 *  AI payload is unusable so the caller can drop it. */
export function hydrateQuestionFromAI(
  scaffold: MockQuestion,
  aq: Record<string, unknown>
): MockQuestion | null {
  const stem = typeof aq.stem === "string" ? aq.stem.trim() : "";
  if (!stem) return null;
  const explanation = typeof aq.explanation === "string" ? aq.explanation.trim() : "";
  const type = (typeof aq.type === "string" ? aq.type : scaffold.type) as QType;
  const difficulty = ((): "easy" | "medium" | "hard" => {
    const d = typeof aq.difficulty === "string" ? aq.difficulty.toLowerCase() : "";
    return d === "easy" || d === "medium" || d === "hard" ? d : scaffold.difficulty;
  })();
  const options = Array.isArray(aq.options)
    ? aq.options.map((o) => String(o)).filter((s) => s.trim().length > 0)
    : undefined;
  const correctIndex = Number.isInteger(aq.correctIndex) ? (aq.correctIndex as number) : -1;
  const correctIndices = Array.isArray(aq.correctIndices)
    ? (aq.correctIndices as unknown[]).filter((x): x is number => Number.isInteger(x))
    : undefined;
  const pairs = Array.isArray(aq.pairs)
    ? (aq.pairs as Array<{ left?: unknown; right?: unknown }>)
        .map((p) => ({ left: String(p?.left ?? ""), right: String(p?.right ?? "") }))
        .filter((p) => p.left && p.right)
    : undefined;
  const rawAnswer = aq.answer;

  const base: MockQuestion = { ...scaffold, prompt: stem, explanation, type, difficulty };
  switch (type) {
    case "mcq_single":
    case "assertion_reason":
    case "case_study":
    case "passage":
    case "diagram":
    case "image": {
      if (!options || options.length < 2) return null;
      const idx = correctIndex >= 0 && correctIndex < options.length ? correctIndex : 0;
      return { ...base, options, answer: options[idx] };
    }
    case "mcq_multi": {
      if (!options || options.length < 2) return null;
      const idxs = (correctIndices ?? []).filter((i) => i >= 0 && i < options.length);
      if (!idxs.length) return null;
      return { ...base, options, answer: idxs.map((i) => options[i]) };
    }
    case "true_false": {
      const opts = ["True", "False"];
      const idx = correctIndex === 0 || correctIndex === 1
        ? correctIndex
        : String(rawAnswer).toLowerCase().startsWith("t") ? 0 : 1;
      return { ...base, options: opts, answer: opts[idx] };
    }
    case "numerical": {
      const n = typeof rawAnswer === "number" ? rawAnswer : Number(rawAnswer);
      if (!Number.isFinite(n)) return null;
      return { ...base, answer: n };
    }
    case "match": {
      if (!pairs || pairs.length < 2) return null;
      return { ...base, pairs, answer: pairs.map((p) => p.right) };
    }
    case "fill_blank":
    case "one_word":
    case "short":
    case "long": {
      const a = typeof rawAnswer === "string" ? rawAnswer.trim() : String(rawAnswer ?? "").trim();
      if (!a) return null;
      return { ...base, answer: a };
    }
  }
  return null;
}

export function scoreAttempt(test: MockTest, attempt: MockAttempt): MockAttempt {
  let correct = 0, wrong = 0, skipped = 0, score = 0, negative = 0;
  const maxScore = test.questions.reduce((s, q) => s + q.marks, 0);
  for (const q of test.questions) {
    const a = attempt.answers[q.id];
    if (!a || (a.selected === undefined && !a.text)) { skipped++; continue; }
    const ok = isCorrect(q, a);
    if (ok) { correct++; score += q.marks; }
    else { wrong++; score -= q.negative; negative += q.negative; }
  }
  const answered = correct + wrong;
  return {
    ...attempt,
    submittedAt: Date.now(),
    status: "submitted",
    score, maxScore, correct, wrong, skipped, negative,
    accuracy: answered ? Math.round((correct / answered) * 100) : 0,
  };
}

function isCorrect(q: MockQuestion, a: MockAnswerState): boolean {
  const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
  if (q.type === "mcq_multi") {
    const sel = Array.isArray(a.selected) ? a.selected.map(norm).sort() : [];
    const ans = Array.isArray(q.answer) ? q.answer.map(norm).sort() : [];
    return sel.length === ans.length && sel.every((v, i) => v === ans[i]);
  }
  if (["short", "long", "fill_blank", "one_word", "numerical"].includes(q.type)) {
    return norm(a.text ?? a.selected) === norm(Array.isArray(q.answer) ? q.answer[0] : q.answer);
  }
  if (q.type === "match") {
    const sel = Array.isArray(a.selected) ? a.selected.map(norm) : [];
    const ans = Array.isArray(q.answer) ? q.answer.map(norm) : [];
    return sel.length === ans.length && sel.every((v, i) => v === ans[i]);
  }
  return norm(a.selected) === norm(Array.isArray(q.answer) ? q.answer[0] : q.answer);
}
