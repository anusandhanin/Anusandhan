// Teacher-experience helpers for the Mock Test Studio.
// Pure, read-only derivations over existing MockTest / MockAttempt data.
// No backend calls, no persistence, no mutation — safe to import anywhere.

import type { MockTest, MockAttempt, MockAnswerState, MockQuestion, Difficulty } from "./mock-tests";

/* ============================== utils ============================== */

const norm = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const answerString = (a?: MockAnswerState): string =>
  a?.selected !== undefined
    ? (Array.isArray(a.selected) ? a.selected.join(", ") : String(a.selected))
    : (a?.text || "");
const isCorrect = (q: MockQuestion, a?: MockAnswerState) => {
  const stu = answerString(a);
  if (!stu) return false;
  const ans = Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer);
  return norm(stu, ans);
};
const attemptsForTest = (tid: string, all: MockAttempt[]) =>
  all.filter(x => x.testId === tid && x.status === "submitted").sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));

/* ============================== preflight ============================== */

export interface Preflight {
  title: string;
  totalQuestions: number;
  durationMinutes: number;
  difficultyMix: Record<Difficulty | "easy" | "medium" | "hard", number>;
  topics: string[];
  subjects: string[];
  negativeMarking: number;
  totalMarks: number;
  recommendedPacePerQ: number; // seconds
  readiness: number;           // 0..100
  ramanNote: string;
  bestPrior?: { pct: number; when: number };
  weakTopics: string[];
}

export function preflightFor(test: MockTest, allAttempts: MockAttempt[]): Preflight {
  const diffMix: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
  const topics = new Map<string, number>();
  const subjects = new Set<string>();
  let totalMarks = 0;
  for (const q of test.questions) {
    diffMix[q.difficulty] = (diffMix[q.difficulty] || 0) + 1;
    if (q.topic) topics.set(q.topic, (topics.get(q.topic) || 0) + 1);
    if (q.subject) subjects.add(q.subject);
    totalMarks += q.marks;
  }
  const pace = Math.max(20, Math.round((test.durationMinutes * 60) / Math.max(1, test.questions.length)));

  const prior = attemptsForTest(test.id, allAttempts);
  const best = prior.length
    ? prior.reduce((b, a) => ((a.accuracy || 0) > (b.accuracy || 0) ? a : b))
    : undefined;

  // Weak topics from most recent attempt if any.
  const last = prior[0];
  const weakTopics: string[] = [];
  if (last) {
    const byTopic = new Map<string, { c: number; t: number }>();
    for (const q of test.questions) {
      const k = q.topic || "";
      if (!k) continue;
      const cur = byTopic.get(k) || { c: 0, t: 0 };
      cur.t++;
      if (isCorrect(q, last.answers[q.id])) cur.c++;
      byTopic.set(k, cur);
    }
    const ranked = Array.from(byTopic.entries()).map(([k, v]) => ({ k, acc: v.t ? v.c / v.t : 1 }));
    weakTopics.push(...ranked.filter(r => r.acc < 0.6).sort((a, b) => a.acc - b.acc).slice(0, 3).map(r => r.k));
  }

  const readiness = Math.round(
    Math.min(100, (best?.accuracy || 40) * 0.7 + Math.min(prior.length, 6) * 5)
  );

  const ramanNote = (() => {
    if (!prior.length) {
      return `First attempt on this paper. Aim to keep an even pace — around ${pace}s per question — and read every stem twice before you commit.`;
    }
    const parts: string[] = [];
    if (weakTopics.length) {
      parts.push(`Last time ${weakTopics[0]} slowed you down. Move on if a question crosses ${Math.round(pace * 1.5)}s and return to it.`);
    } else {
      parts.push(`Your last run was steady. Try to shave a few seconds off your average without sacrificing accuracy.`);
    }
    if (best && (best.accuracy || 0) >= 70) {
      parts.push(`Your best here is ${Math.round(best.accuracy || 0)}%. A calm, unhurried run is enough to beat it.`);
    }
    return parts.join(" ");
  })();

  return {
    title: test.title,
    totalQuestions: test.questions.length,
    durationMinutes: test.durationMinutes,
    difficultyMix: diffMix as Preflight["difficultyMix"],
    topics: Array.from(topics.keys()).slice(0, 8),
    subjects: Array.from(subjects),
    negativeMarking: test.negativeMarking,
    totalMarks,
    recommendedPacePerQ: pace,
    readiness,
    ramanNote,
    bestPrior: best ? { pct: Math.round(best.accuracy || 0), when: best.submittedAt || 0 } : undefined,
    weakTopics,
  };
}

/* ============================== resume card ============================== */

export interface ResumeStats {
  completed: number;
  remaining: number;
  totalQuestions: number;
  remainingSec: number;
  estimatedToFinishSec: number;
  lastTopic: string | null;
  progressPct: number;
}

export function resumeStatsFor(test: MockTest, attempt: MockAttempt): ResumeStats {
  const total = test.questions.length;
  let completed = 0;
  for (const q of test.questions) {
    const a = attempt.answers[q.id];
    if (a && (a.selected !== undefined || (a.text && a.text.trim()))) completed++;
  }
  const remaining = Math.max(0, total - completed);
  const remainingSec = Math.max(0, test.durationMinutes * 60 - (attempt.durationUsedSec || 0));
  const avgSoFar = attempt.durationUsedSec && completed > 0
    ? attempt.durationUsedSec / completed
    : Math.max(20, Math.round((test.durationMinutes * 60) / Math.max(1, total)));
  const estimatedToFinishSec = Math.round(avgSoFar * remaining);
  const lastQ = test.questions[Math.min(total - 1, attempt.currentIndex || 0)];
  return {
    completed, remaining, totalQuestions: total,
    remainingSec, estimatedToFinishSec,
    lastTopic: lastQ?.topic || lastQ?.subject || null,
    progressPct: Math.round((completed / Math.max(1, total)) * 100),
  };
}

/* ============================== achievements ============================== */

export type AchievementKind =
  | "personal_best" | "fastest" | "highest_accuracy"
  | "confidence_up" | "time_mgmt_up" | "streak";

export interface Achievement {
  kind: AchievementKind;
  label: string;
  detail: string;
}

export function achievementsFor(test: MockTest, attempt: MockAttempt, all: MockAttempt[]): Achievement[] {
  if (attempt.status !== "submitted") return [];
  const out: Achievement[] = [];
  const prior = attemptsForTest(test.id, all).filter(a => a.id !== attempt.id);
  const pct = attempt.maxScore ? Math.round(((attempt.score || 0) / attempt.maxScore) * 100) : 0;

  if (prior.length) {
    const bestPct = Math.max(...prior.map(a => a.maxScore ? Math.round(((a.score || 0) / a.maxScore) * 100) : 0));
    const bestAcc = Math.max(...prior.map(a => a.accuracy || 0));
    const bestTime = Math.min(...prior.map(a => a.durationUsedSec || Infinity));

    if (pct > bestPct + 2) out.push({ kind: "personal_best", label: "New personal best", detail: `+${pct - bestPct}% over your previous best.` });
    if ((attempt.accuracy || 0) > bestAcc + 2) out.push({ kind: "highest_accuracy", label: "Highest accuracy yet", detail: `Accuracy climbed to ${attempt.accuracy}%.` });
    if ((attempt.durationUsedSec || 0) < bestTime - 30 && pct >= 60) out.push({ kind: "fastest", label: "Fastest completion", detail: `Finished ${Math.round((bestTime - (attempt.durationUsedSec || 0)) / 60)} min sooner.` });

    // Confidence calibration up: fraction of high-confidence that were correct vs previous.
    const calib = (a: MockAttempt) => {
      const qs = test.questions;
      let hi = 0, hiRight = 0;
      for (const q of qs) {
        const ans = a.answers[q.id];
        if (ans?.confidence === "high") { hi++; if (isCorrect(q, ans)) hiRight++; }
      }
      return hi ? hiRight / hi : null;
    };
    const now = calib(attempt), prev = calib(prior[0]);
    if (now !== null && prev !== null && now > prev + 0.1) {
      out.push({ kind: "confidence_up", label: "Improved confidence", detail: `High-confidence answers are landing more often.` });
    }
  } else if (pct >= 80) {
    out.push({ kind: "personal_best", label: "Strong debut", detail: `${pct}% on your first attempt — a solid baseline.` });
  }

  // Streak across all tests
  const allSubmitted = all.filter(a => a.status === "submitted").sort((a, b) => (a.submittedAt || 0) - (b.submittedAt || 0));
  if (allSubmitted.length >= 3) {
    const last3 = allSubmitted.slice(-3);
    if (last3.every(a => (a.accuracy || 0) >= 60)) {
      out.push({ kind: "streak", label: "Consistency streak", detail: `Three attempts above 60% in a row.` });
    }
  }
  return out;
}

/* ============================== raman memory ============================== */

export interface MemoryNote { text: string; tone: "info" | "ok" | "warn"; }

export function memoryNotesFor(test: MockTest, attempt: MockAttempt, all: MockAttempt[]): MemoryNote[] {
  const out: MemoryNote[] = [];
  const prior = attemptsForTest(test.id, all).filter(a => a.id !== attempt.id);
  if (!prior.length) return out;

  // Speed change per topic
  const timeByTopic = (a: MockAttempt) => {
    const m = new Map<string, { ms: number; n: number }>();
    for (const q of test.questions) {
      const k = q.topic; if (!k) continue;
      const ans = a.answers[q.id]; if (!ans?.timeSpentMs) continue;
      const cur = m.get(k) || { ms: 0, n: 0 };
      cur.ms += ans.timeSpentMs; cur.n++;
      m.set(k, cur);
    }
    return m;
  };
  const now = timeByTopic(attempt), prev = timeByTopic(prior[0]);
  now.forEach((v, k) => {
    const p = prev.get(k);
    if (!p || p.n === 0 || v.n === 0) return;
    const nowAvg = v.ms / v.n, prevAvg = p.ms / p.n;
    const delta = (prevAvg - nowAvg) / prevAvg;
    if (delta > 0.15) out.push({ text: `You solved ${k} ${Math.round(delta * 100)}% faster than last time.`, tone: "ok" });
    else if (delta < -0.2) out.push({ text: `${k} took noticeably longer this time — worth a focused review.`, tone: "warn" });
  });

  // Accuracy trend on same test
  const pctOf = (a: MockAttempt) => a.maxScore ? ((a.score || 0) / a.maxScore) * 100 : 0;
  const curPct = pctOf(attempt);
  const streak = prior.slice(0, 2).every(a => curPct > pctOf(a));
  if (streak && prior.length >= 2) out.push({ text: "Third consecutive improvement on this paper — the pattern is holding.", tone: "ok" });

  // Weak-topic memory
  const weakLast = (() => {
    const m = new Map<string, { c: number; t: number }>();
    for (const q of test.questions) {
      const k = q.topic; if (!k) continue;
      const cur = m.get(k) || { c: 0, t: 0 };
      cur.t++;
      if (isCorrect(q, prior[0].answers[q.id])) cur.c++;
      m.set(k, cur);
    }
    return Array.from(m.entries()).map(([k, v]) => ({ k, acc: v.t ? v.c / v.t : 1 })).sort((a, b) => a.acc - b.acc)[0];
  })();
  const weakNow = (() => {
    const m = new Map<string, { c: number; t: number }>();
    for (const q of test.questions) {
      const k = q.topic; if (!k) continue;
      const cur = m.get(k) || { c: 0, t: 0 };
      cur.t++;
      if (isCorrect(q, attempt.answers[q.id])) cur.c++;
      m.set(k, cur);
    }
    return Array.from(m.entries()).map(([k, v]) => ({ k, acc: v.t ? v.c / v.t : 1 })).sort((a, b) => a.acc - b.acc)[0];
  })();
  if (weakLast && weakNow && weakLast.k === weakNow.k && weakNow.acc < 0.6) {
    out.push({ text: `${weakNow.k} remains your weakest area on this paper.`, tone: "warn" });
  }

  return out.slice(0, 4);
}

/* ============================== teacher journal ============================== */

export interface JournalEntry {
  attemptId: string;
  testId: string;
  testTitle: string;
  when: number;
  scorePct: number;
  notes: string[];
}

export function journalFor(tests: MockTest[], all: MockAttempt[], limit = 10): JournalEntry[] {
  const submitted = all
    .filter(a => a.status === "submitted" && a.submittedAt)
    .sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  const out: JournalEntry[] = [];
  for (const a of submitted.slice(0, limit)) {
    const t = tests.find(x => x.id === a.testId); if (!t) continue;
    const pct = a.maxScore ? Math.round(((a.score || 0) / a.maxScore) * 100) : 0;
    const notes: string[] = [];

    // Weakest topic
    const byTopic = new Map<string, { c: number; t: number }>();
    for (const q of t.questions) {
      const k = q.topic || q.subject; if (!k) continue;
      const cur = byTopic.get(k) || { c: 0, t: 0 };
      cur.t++; if (isCorrect(q, a.answers[q.id])) cur.c++;
      byTopic.set(k, cur);
    }
    const ranked = Array.from(byTopic.entries()).map(([k, v]) => ({ k, acc: v.t ? v.c / v.t : 1 })).sort((x, y) => x.acc - y.acc);
    if (ranked[0] && ranked[0].acc < 0.6) notes.push(`${ranked[0].k} needs more revision.`);

    // Time usage
    const used = a.durationUsedSec || 0;
    const total = t.durationMinutes * 60;
    if (used < total * 0.7) notes.push("Time management improved — you finished with time to spare.");
    else if (used >= total * 0.98) notes.push("Time was tight — pace needs work.");

    // Confidence calibration
    let hi = 0, hiRight = 0;
    for (const q of t.questions) {
      const ans = a.answers[q.id];
      if (ans?.confidence === "high") { hi++; if (isCorrect(q, ans)) hiRight++; }
    }
    if (hi >= 3) {
      const ratio = hiRight / hi;
      if (ratio >= 0.8) notes.push("Confidence is becoming more accurate.");
      else if (ratio <= 0.4) notes.push("High-confidence answers missed too often — slow down before committing.");
    }

    if (pct >= 80) notes.push("Ready for harder questions on this material.");
    else if (pct >= 60) notes.push("A steady attempt — keep building volume.");

    out.push({
      attemptId: a.id, testId: t.id, testTitle: t.title,
      when: a.submittedAt || 0, scorePct: pct,
      notes: notes.slice(0, 4),
    });
  }
  return out;
}

/* ============================== exam replay ============================== */

export interface ReplayEvent {
  index: number;
  qid: string;
  prompt: string;
  topic: string;
  difficulty: MockQuestion["difficulty"];
  timeSec: number;
  correct: boolean;
  attempted: boolean;
  marked: boolean;
  confidence?: "low" | "med" | "high";
  band: "quick" | "normal" | "slow";
}

export function replayTimelineFor(test: MockTest, attempt: MockAttempt): ReplayEvent[] {
  const times = test.questions.map(q => Math.round(((attempt.answers[q.id]?.timeSpentMs) || 0) / 1000));
  const nonZero = times.filter(t => t > 0);
  const avg = nonZero.length ? nonZero.reduce((s, x) => s + x, 0) / nonZero.length : 30;
  return test.questions.map((q, i) => {
    const a = attempt.answers[q.id];
    const t = times[i];
    const attempted = !!(a && (a.selected !== undefined || (a.text && a.text.trim())));
    const band: ReplayEvent["band"] = t < avg * 0.5 ? "quick" : t > avg * 1.6 ? "slow" : "normal";
    return {
      index: i, qid: q.id, prompt: q.prompt, topic: q.topic || q.subject || "—",
      difficulty: q.difficulty, timeSec: t,
      correct: isCorrect(q, a), attempted,
      marked: !!a?.marked, confidence: a?.confidence, band,
    };
  });
}
