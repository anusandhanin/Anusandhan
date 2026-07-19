/**
 * Exam Memory — the durable "personal mentor" profile.
 *
 * Everything here is derived from REAL student history: `loadAttempts()` +
 * `loadTests()` from mock-tests.ts. Nothing is fabricated. The derived
 * profile is persisted to localStorage under a versioned key so that
 * future mocks can boot with the mentor's memory intact even before the
 * heavier recompute finishes.
 *
 * Every future recommendation (pre-test predictions, live nudges,
 * post-test suggestions) should read `readExamMemory()` — it is the
 * single source of truth for what Anusandhan "remembers" about the
 * student's mock-test behaviour.
 */

import type { MockTest, MockAttempt, MockQuestion, MockAnswerState, QType } from "@/lib/mock-tests";
import { loadTests, loadAttempts } from "@/lib/mock-tests";

const LS_KEY = "anusandhan.mocktests.memory.v1";

/* --------------------------------- Types --------------------------------- */

export type ConfidenceLevel = "low" | "med" | "high";
export type DifficultyLevel = "easy" | "medium" | "hard";

export interface TopicMemoryEntry {
  key: string;
  attempts: number;      // total questions attempted across all mocks
  correct: number;
  guessCount: number;    // answered but marked confidence "low"
  wrongCount: number;
  accuracy: number;      // 0-100
  lastSeenAt: number;    // ms
  avgSecPerQ: number;
}

export interface QuestionTypeMemoryEntry {
  type: QType;
  attempts: number;
  correct: number;
  accuracy: number;
  avgSecPerQ: number;
}

export interface DifficultyMemoryEntry {
  level: DifficultyLevel;
  attempts: number;
  correct: number;
  accuracy: number;
}

export interface ConfidenceCalibrationEntry {
  level: ConfidenceLevel;
  count: number;
  correct: number;
  accuracy: number;
}

export interface RevisionHistoryEntry {
  attemptId: string;
  testId: string;
  scorePct: number;
  weakTopics: string[];      // top 3 topics with lowest accuracy in that mock
  submittedAt: number;
  addressedNext: boolean;    // did the next mock cover any weak topic?
}

export interface ExamMemory {
  version: 1;
  updatedAt: number;

  // Meta
  totalMocks: number;
  totalQuestions: number;
  totalCorrect: number;
  totalWrong: number;
  totalSkipped: number;

  // Pace signals
  avgSecPerQ: number;                     // rolling
  avgSecPerQByDifficulty: Record<DifficultyLevel, number>;

  // Preferences (derived, not user-declared)
  preferredDifficulty: DifficultyLevel;   // difficulty with highest accuracy × exposure
  preferredQuestionTypes: QType[];        // top 3 by accuracy × exposure
  averageAttemptDurationMin: number;

  // Domain profile
  topics: TopicMemoryEntry[];             // all topics ever seen, sorted by lowest accuracy first
  questionTypes: QuestionTypeMemoryEntry[];
  difficulty: DifficultyMemoryEntry[];
  confidenceCalibration: ConfidenceCalibrationEntry[];

  // Curated signal lists
  frequentlyWrongConcepts: string[];      // top 5 topics with ≥3 attempts and accuracy <50%
  frequentlyGuessedTopics: string[];      // top 5 by guess rate
  strongestSubjects: string[];            // top 3 subjects by accuracy
  weakestChapters: string[];              // top 5 chapters with lowest accuracy

  // Learning velocity
  accuracyTrend7d: number;                // %-point delta over 7d window vs prior window
  accuracyTrend30d: number;
  streakDays: number;                     // distinct submit days in last 30d

  // Revision loop
  revisionHistory: RevisionHistoryEntry[]; // most recent first (cap 20)
}

/* -------------------------------- Helpers -------------------------------- */

const norm = (v: unknown) =>
  Array.isArray(v)
    ? v.map((x) => String(x).trim().toLowerCase()).sort().join("|")
    : String(v ?? "").trim().toLowerCase();

function isAnswered(a?: MockAnswerState) {
  return !!a && (a.selected !== undefined || (!!a.text && a.text.length > 0));
}

function isCorrect(q: MockQuestion, a?: MockAnswerState) {
  if (!a) return false;
  const s = a.selected !== undefined ? norm(a.selected) : norm(a.text);
  const ans = norm(q.answer);
  return !!s && s === ans;
}

function pushSortedByLowestAccuracy<T extends { accuracy: number; attempts?: number; count?: number }>(rows: T[]) {
  return [...rows].sort((a, b) => a.accuracy - b.accuracy);
}

const EMPTY: ExamMemory = {
  version: 1,
  updatedAt: 0,
  totalMocks: 0,
  totalQuestions: 0,
  totalCorrect: 0,
  totalWrong: 0,
  totalSkipped: 0,
  avgSecPerQ: 0,
  avgSecPerQByDifficulty: { easy: 0, medium: 0, hard: 0 },
  preferredDifficulty: "medium",
  preferredQuestionTypes: [],
  averageAttemptDurationMin: 0,
  topics: [],
  questionTypes: [],
  difficulty: [],
  confidenceCalibration: [],
  frequentlyWrongConcepts: [],
  frequentlyGuessedTopics: [],
  strongestSubjects: [],
  weakestChapters: [],
  accuracyTrend7d: 0,
  accuracyTrend30d: 0,
  streakDays: 0,
  revisionHistory: [],
};

/* -------------------------------- Recompute ------------------------------ */

export function computeExamMemory(): ExamMemory {
  if (typeof window === "undefined") return EMPTY;
  const tests = loadTests();
  const attempts = loadAttempts().filter((a) => a.status === "submitted");
  if (!attempts.length || !tests.length) return EMPTY;

  const testById = new Map(tests.map((t) => [t.id, t]));

  // Accumulators
  const topicMap = new Map<string, { attempts: number; correct: number; guess: number; wrong: number; last: number; timeSec: number }>();
  const subjectMap = new Map<string, { attempts: number; correct: number }>();
  const chapterMap = new Map<string, { attempts: number; correct: number }>();
  const typeMap = new Map<QType, { attempts: number; correct: number; timeSec: number }>();
  const diffMap = new Map<DifficultyLevel, { attempts: number; correct: number; timeSec: number }>();
  const confMap = new Map<ConfidenceLevel, { count: number; correct: number }>();

  let totalQ = 0, totalC = 0, totalW = 0, totalS = 0, totalTimeSec = 0;

  const perAttemptScore: { attemptId: string; testId: string; scorePct: number; submittedAt: number; weak: string[] }[] = [];

  for (const at of attempts) {
    const t = testById.get(at.testId);
    if (!t) continue;
    const localTopic = new Map<string, { c: number; t: number }>();
    for (const q of t.questions) {
      const a = at.answers[q.id];
      const secOnQ = Math.max(0, Math.round((a?.timeSpentMs ?? 0) / 1000));
      totalTimeSec += secOnQ;

      // Topic
      const tk = (q.topic || q.subject || "General").trim();
      const tm = topicMap.get(tk) ?? { attempts: 0, correct: 0, guess: 0, wrong: 0, last: 0, timeSec: 0 };
      const answered = isAnswered(a);
      const correct = answered && isCorrect(q, a);
      tm.attempts += answered ? 1 : 0;
      tm.correct += correct ? 1 : 0;
      tm.wrong += answered && !correct ? 1 : 0;
      tm.guess += answered && a?.confidence === "low" ? 1 : 0;
      tm.last = Math.max(tm.last, at.submittedAt || at.startedAt);
      tm.timeSec += secOnQ;
      topicMap.set(tk, tm);

      const lt = localTopic.get(tk) ?? { c: 0, t: 0 };
      lt.t++; if (correct) lt.c++;
      localTopic.set(tk, lt);

      // Subject / chapter
      if (q.subject) {
        const s = subjectMap.get(q.subject) ?? { attempts: 0, correct: 0 };
        s.attempts += answered ? 1 : 0;
        s.correct += correct ? 1 : 0;
        subjectMap.set(q.subject, s);
      }
      if (q.chapter) {
        const c = chapterMap.get(q.chapter) ?? { attempts: 0, correct: 0 };
        c.attempts += answered ? 1 : 0;
        c.correct += correct ? 1 : 0;
        chapterMap.set(q.chapter, c);
      }

      // Type
      const ty = typeMap.get(q.type) ?? { attempts: 0, correct: 0, timeSec: 0 };
      ty.attempts += answered ? 1 : 0;
      ty.correct += correct ? 1 : 0;
      ty.timeSec += secOnQ;
      typeMap.set(q.type, ty);

      // Difficulty
      const dm = diffMap.get(q.difficulty) ?? { attempts: 0, correct: 0, timeSec: 0 };
      dm.attempts += answered ? 1 : 0;
      dm.correct += correct ? 1 : 0;
      dm.timeSec += secOnQ;
      diffMap.set(q.difficulty, dm);

      // Confidence calibration
      if (answered && a?.confidence) {
        const cm = confMap.get(a.confidence) ?? { count: 0, correct: 0 };
        cm.count += 1;
        cm.correct += correct ? 1 : 0;
        confMap.set(a.confidence, cm);
      }

      totalQ += 1;
      if (answered) { if (correct) totalC++; else totalW++; } else totalS++;
    }

    // Weakest topics for this attempt (min 2 questions)
    const weak = Array.from(localTopic.entries())
      .filter(([, v]) => v.t >= 2)
      .map(([k, v]) => ({ k, acc: v.c / v.t }))
      .sort((a, b) => a.acc - b.acc)
      .slice(0, 3)
      .map((r) => r.k);

    const scorePct = at.maxScore ? Math.round((Math.max(0, at.score || 0) / at.maxScore) * 100) : 0;
    perAttemptScore.push({ attemptId: at.id, testId: at.testId, scorePct, submittedAt: at.submittedAt || at.startedAt, weak });
  }

  // Build entry arrays
  const topics: TopicMemoryEntry[] = Array.from(topicMap.entries()).map(([key, v]) => ({
    key,
    attempts: v.attempts,
    correct: v.correct,
    wrongCount: v.wrong,
    guessCount: v.guess,
    accuracy: v.attempts ? Math.round((v.correct / v.attempts) * 100) : 0,
    lastSeenAt: v.last,
    avgSecPerQ: v.attempts ? Math.round(v.timeSec / v.attempts) : 0,
  }));

  const questionTypes: QuestionTypeMemoryEntry[] = Array.from(typeMap.entries()).map(([type, v]) => ({
    type,
    attempts: v.attempts,
    correct: v.correct,
    accuracy: v.attempts ? Math.round((v.correct / v.attempts) * 100) : 0,
    avgSecPerQ: v.attempts ? Math.round(v.timeSec / v.attempts) : 0,
  }));

  const difficulty: DifficultyMemoryEntry[] = (["easy", "medium", "hard"] as DifficultyLevel[]).map((level) => {
    const v = diffMap.get(level);
    return {
      level,
      attempts: v?.attempts ?? 0,
      correct: v?.correct ?? 0,
      accuracy: v && v.attempts ? Math.round((v.correct / v.attempts) * 100) : 0,
    };
  });

  const confidenceCalibration: ConfidenceCalibrationEntry[] = (["high", "med", "low"] as ConfidenceLevel[]).map((level) => {
    const v = confMap.get(level);
    return {
      level,
      count: v?.count ?? 0,
      correct: v?.correct ?? 0,
      accuracy: v && v.count ? Math.round((v.correct / v.count) * 100) : 0,
    };
  });

  // Curated lists
  const frequentlyWrongConcepts = pushSortedByLowestAccuracy(topics)
    .filter((t) => t.attempts >= 3 && t.accuracy < 50)
    .slice(0, 5)
    .map((t) => t.key);

  const frequentlyGuessedTopics = [...topics]
    .filter((t) => t.attempts >= 3)
    .map((t) => ({ key: t.key, ratio: t.guessCount / Math.max(1, t.attempts) }))
    .sort((a, b) => b.ratio - a.ratio)
    .filter((r) => r.ratio >= 0.25)
    .slice(0, 5)
    .map((r) => r.key);

  const strongestSubjects = Array.from(subjectMap.entries())
    .filter(([, v]) => v.attempts >= 5)
    .map(([k, v]) => ({ k, acc: v.correct / v.attempts }))
    .sort((a, b) => b.acc - a.acc)
    .slice(0, 3)
    .map((r) => r.k);

  const weakestChapters = Array.from(chapterMap.entries())
    .filter(([, v]) => v.attempts >= 3)
    .map(([k, v]) => ({ k, acc: v.correct / v.attempts }))
    .sort((a, b) => a.acc - b.acc)
    .slice(0, 5)
    .map((r) => r.k);

  // Preferred difficulty: score by accuracy × log(exposure)
  const diffScored = difficulty.map((d) => ({
    level: d.level,
    score: d.attempts ? d.accuracy * Math.log(1 + d.attempts) : -1,
  }));
  diffScored.sort((a, b) => b.score - a.score);
  const preferredDifficulty = (diffScored[0]?.score ?? -1) >= 0 ? diffScored[0].level : "medium";

  // Preferred question types: accuracy × exposure, min 3 attempts
  const preferredQuestionTypes = [...questionTypes]
    .filter((q) => q.attempts >= 3)
    .sort((a, b) => (b.accuracy * Math.log(1 + b.attempts)) - (a.accuracy * Math.log(1 + a.attempts)))
    .slice(0, 3)
    .map((q) => q.type);

  const totalAnswered = totalC + totalW;
  const avgSecPerQ = totalAnswered ? Math.round(totalTimeSec / totalAnswered) : 0;
  const avgSecPerQByDifficulty: Record<DifficultyLevel, number> = {
    easy:   diffMap.get("easy")?.attempts   ? Math.round(diffMap.get("easy")!.timeSec   / diffMap.get("easy")!.attempts)   : 0,
    medium: diffMap.get("medium")?.attempts ? Math.round(diffMap.get("medium")!.timeSec / diffMap.get("medium")!.attempts) : 0,
    hard:   diffMap.get("hard")?.attempts   ? Math.round(diffMap.get("hard")!.timeSec   / diffMap.get("hard")!.attempts)   : 0,
  };

  // Learning velocity — accuracy delta 7d vs prior 7d, 30d vs prior 30d
  const now = Date.now();
  const windowAcc = (fromMs: number, toMs: number) => {
    let c = 0, w = 0;
    for (const at of attempts) {
      const ts = at.submittedAt || at.startedAt;
      if (ts < fromMs || ts >= toMs) continue;
      c += at.correct || 0; w += at.wrong || 0;
    }
    const tot = c + w;
    return tot ? Math.round((c / tot) * 100) : null;
  };
  const cur7 = windowAcc(now - 7 * 86400_000, now);
  const prev7 = windowAcc(now - 14 * 86400_000, now - 7 * 86400_000);
  const cur30 = windowAcc(now - 30 * 86400_000, now);
  const prev30 = windowAcc(now - 60 * 86400_000, now - 30 * 86400_000);
  const accuracyTrend7d = cur7 !== null && prev7 !== null ? cur7 - prev7 : 0;
  const accuracyTrend30d = cur30 !== null && prev30 !== null ? cur30 - prev30 : 0;

  const streakDays = new Set(
    attempts
      .filter((a) => (a.submittedAt || a.startedAt) >= now - 30 * 86400_000)
      .map((a) => new Date(a.submittedAt || a.startedAt).toISOString().slice(0, 10)),
  ).size;

  // Revision history — did each mock actually cover the previous mock's weak topics?
  perAttemptScore.sort((a, b) => a.submittedAt - b.submittedAt);
  const revisionHistory: RevisionHistoryEntry[] = perAttemptScore.map((row, i) => {
    let addressedNext = false;
    const nextRow = perAttemptScore[i + 1];
    if (nextRow) {
      const nextTest = testById.get(nextRow.testId);
      const nextTopics = new Set((nextTest?.questions || []).map((q) => (q.topic || q.subject || "General").trim()));
      addressedNext = row.weak.some((w) => nextTopics.has(w));
    }
    return {
      attemptId: row.attemptId,
      testId: row.testId,
      scorePct: row.scorePct,
      weakTopics: row.weak,
      submittedAt: row.submittedAt,
      addressedNext,
    };
  }).reverse().slice(0, 20);

  const totalDurationMin = attempts.reduce((s, a) => s + Math.round((a.durationUsedSec || 0) / 60), 0);
  const averageAttemptDurationMin = attempts.length ? Math.round(totalDurationMin / attempts.length) : 0;

  return {
    version: 1,
    updatedAt: now,
    totalMocks: attempts.length,
    totalQuestions: totalQ,
    totalCorrect: totalC,
    totalWrong: totalW,
    totalSkipped: totalS,
    avgSecPerQ,
    avgSecPerQByDifficulty,
    preferredDifficulty,
    preferredQuestionTypes,
    averageAttemptDurationMin,
    topics: pushSortedByLowestAccuracy(topics),
    questionTypes: [...questionTypes].sort((a, b) => b.accuracy - a.accuracy),
    difficulty,
    confidenceCalibration,
    frequentlyWrongConcepts,
    frequentlyGuessedTopics,
    strongestSubjects,
    weakestChapters,
    accuracyTrend7d,
    accuracyTrend30d,
    streakDays,
    revisionHistory,
  };
}

/* -------------------------------- Persistence ---------------------------- */

export function readExamMemory(): ExamMemory {
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return computeExamMemory();
    const parsed = JSON.parse(raw) as ExamMemory;
    if (parsed?.version !== 1) return computeExamMemory();
    return parsed;
  } catch {
    return computeExamMemory();
  }
}

export function refreshExamMemory(): ExamMemory {
  const next = computeExamMemory();
  try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch { /* quota */ }
  return next;
}

/**
 * Compute what changed between two memory snapshots so the post-exam UI
 * can show "the mentor learned this from your attempt" cleanly.
 */
export interface ExamMemoryDiff {
  newFrequentlyWrong: string[];
  resolvedFrequentlyWrong: string[];
  newStrongSubjects: string[];
  preferredDifficultyChanged: { from: DifficultyLevel; to: DifficultyLevel } | null;
  accuracyTrendDelta: number;
  streakDelta: number;
}

export function diffExamMemory(prev: ExamMemory, next: ExamMemory): ExamMemoryDiff {
  const setDiff = (a: string[], b: string[]) => a.filter((x) => !b.includes(x));
  return {
    newFrequentlyWrong: setDiff(next.frequentlyWrongConcepts, prev.frequentlyWrongConcepts),
    resolvedFrequentlyWrong: setDiff(prev.frequentlyWrongConcepts, next.frequentlyWrongConcepts),
    newStrongSubjects: setDiff(next.strongestSubjects, prev.strongestSubjects),
    preferredDifficultyChanged:
      prev.preferredDifficulty !== next.preferredDifficulty
        ? { from: prev.preferredDifficulty, to: next.preferredDifficulty }
        : null,
    accuracyTrendDelta: next.accuracyTrend7d - prev.accuracyTrend7d,
    streakDelta: next.streakDays - prev.streakDays,
  };
}
