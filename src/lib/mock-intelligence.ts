// AI Mock Intelligence — placeholder analytics + recommendation engine.
// All "AI" outputs are deterministic stand-ins for GPT-5.5 Responses API.
// Replace the bodies of `recoveryFor`, `mentorFor`, `predictionsFor`,
// `recommendationsFor`, `revisionPlan` with model calls later — keep shapes.

import type { MockTest, MockAttempt, MockQuestion } from "./mock-tests";

export type AttemptWithTest = { test: MockTest; attempt: MockAttempt };

export interface WrongQuestion {
  test: MockTest;
  attempt: MockAttempt;
  question: MockQuestion;
  studentAnswer: string;
  correctAnswer: string;
  marksLost: number;
}

export interface TopicStat {
  key: string;
  correct: number;
  total: number;
  accuracy: number;
  marksLost: number;
}

export interface PaceReport {
  totalTimeUsedSec: number;
  totalTimeAllottedSec: number;
  usedPct: number;
  avgSecPerAnswered: number;
  idealSecPerQ: number;
  pace: "ahead" | "on-track" | "behind";
  paceDeltaPct: number;   // negative = faster than ideal, positive = slower
  questionsAnswered: number;
  questionsSkipped: number;
  finishedEarlyMin: number;
}

export interface TimeManagementReport {
  timeOnCorrectSec: number;
  timeOnWrongSec: number;
  timeOnSkippedSec: number;
  rushedCount: number;       // answered in <50% of estimated time AND wrong
  overthoughtCount: number;  // >150% of estimated time (correct or wrong)
  quickWins: number;         // <=estimated time AND correct
  slowestQuestions: { index: number; topic: string; sec: number; correct: boolean }[];
  insights: string[];
}

export interface ConfidenceCalibration {
  buckets: {
    level: "high" | "med" | "low" | "unmarked";
    label: string;
    count: number;
    correct: number;
    accuracy: number;
  }[];
  overconfidenceGap: number; // % marked "high" that were wrong
  underconfidenceGap: number; // % marked "low" that were correct
  calibrationScore: number;   // 0-100 — higher = better self-awareness
  note: string;
}

export interface ObserverNote {
  tone: "praise" | "observe" | "concern";
  headline: string;
  detail: string;
}

export interface RecoveryReport {
  wrong: WrongQuestion[];
  weakTopics: TopicStat[];
  strongTopics: TopicStat[];
  conceptGaps: { concept: string; reason: string }[];
  marksLost: number;
  confidence: number;     // placeholder %
  readiness: number;      // placeholder %
  priority: { topic: string; reason: string; effort: string }[];
  nextTopics: string[];
  suggestions: string[];
  pace: PaceReport;
  timeMgmt: TimeManagementReport;
  confidenceCal: ConfidenceCalibration;
  observerNotes: ObserverNote[];
}


export interface MentorReport {
  strengths: string[];
  weaknesses: string[];
  mostImprovedSubject: string;
  hardestChapter: string;
  suggestedDailyMinutes: number;
  revisionOrder: string[];
  recommended: {
    nextMock: string;
    practiceQuestions: string;
    flashcards: string;
    notes: string;
  };
}

export interface PredictionReport {
  readiness: number;
  predictedScoreLow: number;
  predictedScoreHigh: number;
  confidence: number;
  estimatedImprovement: number;
  revisionCompletion: number;
  consistency: number;
}

export interface SmartRecommendations {
  nextMock: string;
  nextChapter: string;
  notes: string;
  flashcards: string;
  mindMap: string;
  infographic: string;
  quiz: string;
  studySession: string;
}

export interface RevisionDay {
  day: number;
  date: string;
  goals: string[];
  chapters: string[];
  flashcards: number;
  quizzes: number;
  mock?: boolean;
  hours: number;
  done?: boolean;
}
export interface RevisionPlan {
  span: 3 | 7 | 15 | 30;
  days: RevisionDay[];
}

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
function isCorrect(q: MockQuestion, a: MockAttempt["answers"][string] | undefined) {
  if (!a) return false;
  const stu = a.selected !== undefined
    ? (Array.isArray(a.selected) ? a.selected.map(norm).sort().join("|") : norm(a.selected))
    : norm(a.text);
  const ans = Array.isArray(q.answer)
    ? q.answer.map(norm).sort().join("|")
    : norm(q.answer);
  return !!stu && stu === ans;
}

export function wrongQuestionsFor(test: MockTest, attempt: MockAttempt): WrongQuestion[] {
  const out: WrongQuestion[] = [];
  for (const q of test.questions) {
    const a = attempt.answers[q.id];
    const answered = a && (a.selected !== undefined || a.text);
    if (!answered) continue;
    if (isCorrect(q, a)) continue;
    out.push({
      test, attempt, question: q,
      studentAnswer: a?.selected !== undefined
        ? (Array.isArray(a.selected) ? a.selected.join(", ") : String(a.selected))
        : a?.text || "",
      correctAnswer: Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer),
      marksLost: q.marks + q.negative,
    });
  }
  return out;
}

function topicStats(test: MockTest, attempt: MockAttempt, by: (q: MockQuestion) => string): TopicStat[] {
  const m = new Map<string, TopicStat>();
  for (const q of test.questions) {
    const k = by(q) || "General";
    const s = m.get(k) || { key: k, correct: 0, total: 0, accuracy: 0, marksLost: 0 };
    s.total++;
    const a = attempt.answers[q.id];
    if (isCorrect(q, a)) s.correct++;
    else if (a && (a.selected !== undefined || a.text)) s.marksLost += q.negative;
    else s.marksLost += q.marks;
    m.set(k, s);
  }
  return Array.from(m.values()).map((s) => ({
    ...s, accuracy: s.total ? Math.round((s.correct / s.total) * 100) : 0,
  }));
}

export function recoveryFor(test: MockTest, attempt: MockAttempt): RecoveryReport {
  const wrong = wrongQuestionsFor(test, attempt);
  const topics = topicStats(test, attempt, (q) => q.topic || q.subject || "General")
    .sort((a, b) => a.accuracy - b.accuracy);
  const weakTopics = topics.filter((t) => t.accuracy < 60).slice(0, 6);
  const strongTopics = [...topics].reverse().filter((t) => t.accuracy >= 70).slice(0, 5);
  const marksLost = wrong.reduce((s, w) => s + w.marksLost, 0);

  const conceptGaps = weakTopics.slice(0, 4).map((t) => ({
    concept: t.key,
    reason: `Accuracy ${t.accuracy}% across ${t.total} questions — a focused revision session should close this gap quickly.`,
  }));

  const priority = weakTopics.slice(0, 5).map((t, i) => ({
    topic: t.key,
    reason: i === 0 ? "Lowest accuracy in this attempt" : `Below threshold (${t.accuracy}%)`,
    effort: t.total > 5 ? "~45 min focused" : "~20 min focused",
  }));

  const confidence = Math.max(10, Math.min(95, (attempt.accuracy || 0)));
  const readiness = Math.round(confidence * 0.7 + Math.min(100, (attempt.score || 0)) * 0.3);

  return {
    wrong, weakTopics, strongTopics, conceptGaps,
    marksLost, confidence, readiness,
    priority,
    nextTopics: weakTopics.slice(0, 5).map((t) => t.key),
    suggestions: [
      "Re-attempt the wrong questions in Retry mode to lock in corrections.",
      "Generate flashcards from the top 2 weak topics — review them tomorrow.",
      "Schedule a 15-minute Raman conversation about the toughest concept.",
      "Take a 10-question targeted mock on your weakest chapter within 48 hours.",
    ],
  };
}

export function mentorFor(tests: MockTest[], submitted: MockAttempt[]): MentorReport {
  if (!submitted.length) {
    return {
      strengths: ["—"], weaknesses: ["—"],
      mostImprovedSubject: "—", hardestChapter: "—",
      suggestedDailyMinutes: 60,
      revisionOrder: ["Take a baseline mock first"],
      recommended: { nextMock: "Baseline test", practiceQuestions: "Start with 10-Q quick quiz", flashcards: "—", notes: "—" },
    };
  }
  // Aggregate accuracy by subject
  const subj = new Map<string, { c: number; t: number }>();
  const chap = new Map<string, { c: number; t: number }>();
  for (const a of submitted) {
    const test = tests.find((t) => t.id === a.testId);
    if (!test) continue;
    for (const q of test.questions) {
      const s = subj.get(q.subject || "General") || { c: 0, t: 0 };
      s.t++; if (isCorrect(q, a.answers[q.id])) s.c++;
      subj.set(q.subject || "General", s);
      if (q.chapter) {
        const c = chap.get(q.chapter) || { c: 0, t: 0 };
        c.t++; if (isCorrect(q, a.answers[q.id])) c.c++;
        chap.set(q.chapter, c);
      }
    }
  }
  const subjList = Array.from(subj.entries()).map(([k, v]) => ({ k, acc: v.t ? v.c / v.t : 0 }));
  const chapList = Array.from(chap.entries()).map(([k, v]) => ({ k, acc: v.t ? v.c / v.t : 0 }));
  const strengths = subjList.sort((a, b) => b.acc - a.acc).slice(0, 3).map((s) => `${s.k} (${Math.round(s.acc * 100)}%)`);
  const weaknesses = subjList.sort((a, b) => a.acc - b.acc).slice(0, 3).map((s) => `${s.k} (${Math.round(s.acc * 100)}%)`);
  const hardest = chapList.sort((a, b) => a.acc - b.acc)[0]?.k || "—";
  const improved = subjList[0]?.k || "—";

  const avgAcc = submitted.reduce((s, a) => s + (a.accuracy || 0), 0) / submitted.length;
  const dailyMin = avgAcc < 50 ? 120 : avgAcc < 70 ? 90 : 60;

  return {
    strengths, weaknesses,
    mostImprovedSubject: improved,
    hardestChapter: hardest,
    suggestedDailyMinutes: dailyMin,
    revisionOrder: weaknesses.map((w) => w.split(" (")[0]),
    recommended: {
      nextMock: `30-question ${weaknesses[0]?.split(" (")[0] || "mixed"} mock`,
      practiceQuestions: `Top 15 from ${hardest}`,
      flashcards: `Deck: ${weaknesses[0]?.split(" (")[0] || "Core"} essentials`,
      notes: `AI Notes — ${weaknesses[0]?.split(" (")[0] || "Revision"} summary`,
    },
  };
}

export function predictionsFor(tests: MockTest[], submitted: MockAttempt[]): PredictionReport {
  if (!submitted.length) {
    return { readiness: 0, predictedScoreLow: 0, predictedScoreHigh: 0, confidence: 0, estimatedImprovement: 0, revisionCompletion: 0, consistency: 0 };
  }
  const avgAcc = submitted.reduce((s, a) => s + (a.accuracy || 0), 0) / submitted.length;
  const last = submitted[0];
  const lastTest = tests.find((t) => t.id === last.testId);
  const max = lastTest ? lastTest.questions.reduce((s, q) => s + q.marks, 0) : 100;
  const predLow = Math.round(max * (avgAcc - 8) / 100);
  const predHigh = Math.round(max * (avgAcc + 8) / 100);
  const days = new Set(submitted.map((a) => new Date(a.submittedAt || a.startedAt).toISOString().slice(0, 10)));
  const consistency = Math.min(100, days.size * 10);
  return {
    readiness: Math.round(Math.min(100, avgAcc * 0.6 + Math.min(submitted.length, 20) * 2)),
    predictedScoreLow: Math.max(0, predLow),
    predictedScoreHigh: Math.min(max, predHigh),
    confidence: Math.round(Math.min(95, 40 + submitted.length * 3)),
    estimatedImprovement: Math.round(Math.min(40, submitted.length * 2)),
    revisionCompletion: Math.round(Math.min(100, submitted.length * 7)),
    consistency,
  };
}

export function recommendationsFor(_tests: MockTest[], submitted: MockAttempt[]): SmartRecommendations {
  const weak = submitted[0] ? "your weakest chapter" : "a starter chapter";
  return {
    nextMock: `25-question targeted mock on ${weak}`,
    nextChapter: `Begin the next high-yield chapter`,
    notes: `Summary notes for ${weak}`,
    flashcards: `Spaced-repetition deck — ${weak}`,
    mindMap: `Concept map of ${weak}`,
    infographic: `Cheat-sheet infographic for ${weak}`,
    quiz: `10-question warmup quiz`,
    studySession: `40-minute focused block tonight`,
  };
}

export function revisionPlan(span: 3 | 7 | 15 | 30, weakTopics: string[]): RevisionPlan {
  const topics = weakTopics.length ? weakTopics : ["Core revision", "Practice", "Mixed review"];
  const days: RevisionDay[] = Array.from({ length: span }, (_, i) => {
    const d = new Date(Date.now() + i * 86400_000);
    const topic = topics[i % topics.length];
    return {
      day: i + 1,
      date: d.toISOString().slice(0, 10),
      goals: [`Master ${topic}`, "Review mistakes from last mock", "30 flashcards"],
      chapters: [topic],
      flashcards: 30,
      quizzes: i % 2 === 0 ? 1 : 0,
      mock: (i + 1) % (span <= 7 ? 3 : 5) === 0,
      hours: span <= 7 ? 2 : 1.5,
    };
  });
  return { span, days };
}
