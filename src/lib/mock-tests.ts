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
  const subj = p.subject || p.sourceLabel || "General";
  const base = {
    id: crypto.randomUUID(),
    type,
    topic: subj,
    chapter: p.chapters?.[0],
    subject: subj,
    difficulty,
    marks: p.marksPerQuestion,
    negative: p.negativeMarking,
    estimatedSeconds: difficulty === "hard" ? 120 : difficulty === "medium" ? 75 : 45,
    explanation:
      "Review the core definition, then apply it to one worked example. Note the boundary condition you might miss under time pressure.",
  };
  switch (type) {
    case "mcq_single":
      return {
        ...base,
        prompt: `Q${n}. In ${subj}, which option best describes the core concept being tested?`,
        options: ["Option A — primary idea", "Option B — close distractor", "Option C — misconception", "Option D — unrelated"],
        answer: "Option A — primary idea",
      };
    case "mcq_multi":
      return {
        ...base,
        prompt: `Q${n}. Select ALL statements about ${subj} that are correct.`,
        options: ["Statement 1", "Statement 2", "Statement 3", "Statement 4"],
        answer: ["Statement 1", "Statement 3"],
      };
    case "true_false":
      return { ...base, prompt: `Q${n}. True or False — the principle in ${subj} applies universally.`, options: ["True", "False"], answer: "False" };
    case "fill_blank":
      return { ...base, prompt: `Q${n}. The fundamental unit of ${subj} is _____.`, answer: "the fundamental unit" };
    case "assertion_reason":
      return {
        ...base,
        prompt: `Q${n}. Assertion (A): A statement about ${subj}.\nReason (R): A supporting statement.`,
        options: [
          "Both A and R are true; R explains A",
          "Both A and R are true; R does not explain A",
          "A is true; R is false",
          "A is false; R is true",
        ],
        answer: "Both A and R are true; R explains A",
      };
    case "match":
      return {
        ...base,
        prompt: `Q${n}. Match the items in Column I with Column II.`,
        pairs: [
          { left: "Item P", right: "Definition 1" },
          { left: "Item Q", right: "Definition 2" },
          { left: "Item R", right: "Definition 3" },
        ],
        answer: ["Definition 1", "Definition 2", "Definition 3"],
      };
    case "case_study":
    case "passage":
      return {
        ...base,
        prompt:
          `Q${n}. Read the passage:\n\n"In a recent study on ${subj}, researchers observed an unexpected pattern that challenged prior assumptions..."\n\nBased on the passage, which interpretation is correct?`,
        options: ["Interpretation A", "Interpretation B", "Interpretation C", "Interpretation D"],
        answer: "Interpretation B",
      };
    case "numerical":
      return { ...base, prompt: `Q${n}. Compute the value to 2 decimal places for the given ${subj} setup.`, answer: 42 };
    case "diagram":
    case "image":
      return {
        ...base,
        prompt: `Q${n}. Refer to the diagram and identify the labelled region most relevant to ${subj}.`,
        options: ["Region A", "Region B", "Region C", "Region D"],
        answer: "Region C",
      };
    case "short":
      return { ...base, prompt: `Q${n}. In 2-3 sentences, explain the key idea of ${subj}.`, answer: "A concise 2-3 sentence explanation covering the core definition and one example." };
    case "long":
      return { ...base, prompt: `Q${n}. Discuss in detail, with examples, the significance of ${subj}.`, answer: "A detailed answer defining the concept, its significance, at least two examples, and one real-world application." };
    case "one_word":
      return { ...base, prompt: `Q${n}. State in one word the central concept of ${subj}.`, answer: "Concept" };
  }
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
