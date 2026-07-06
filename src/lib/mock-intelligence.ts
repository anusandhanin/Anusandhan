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

  const pace = paceFor(test, attempt);
  const timeMgmt = timeManagementFor(test, attempt);
  const confidenceCal = confidenceCalibrationFor(test, attempt);
  const observerNotes = silentObserverNotes({
    accuracy: attempt.accuracy || 0,
    pace, timeMgmt, confidenceCal,
    weakTopics: weakTopics.map((t) => t.key),
    strongTopics: strongTopics.map((t) => t.key),
  });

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
    pace, timeMgmt, confidenceCal, observerNotes,
  };
}

/* ------------------------- Pace / Time / Confidence -------------------------
 * Deterministic, exam-safe analytics. Derived only from what the student
 * already submitted — no answer content is exposed, and none of these helpers
 * run during the exam. Raman uses these post-test to speak like a silent
 * teacher who was watching from the back of the room.
 * -------------------------------------------------------------------------- */

const secOnQ = (q: MockQuestion, a: MockAttempt["answers"][string] | undefined) =>
  Math.max(0, Math.round((a?.timeSpentMs || 0) / 1000));

function isAnswered(a: MockAttempt["answers"][string] | undefined) {
  return !!a && (a.selected !== undefined || (!!a.text && a.text.length > 0));
}

export function paceFor(test: MockTest, attempt: MockAttempt): PaceReport {
  const totalAllotted = test.durationMinutes * 60;
  const used = attempt.durationUsedSec || 0;
  let answered = 0, skipped = 0, spentOnAnswered = 0;
  for (const q of test.questions) {
    const a = attempt.answers[q.id];
    if (isAnswered(a)) { answered++; spentOnAnswered += secOnQ(q, a); }
    else skipped++;
  }
  const ideal = Math.max(1, Math.round(totalAllotted / Math.max(1, test.questions.length)));
  const avg = answered ? Math.round(spentOnAnswered / answered) : 0;
  const deltaPct = avg ? Math.round(((avg - ideal) / ideal) * 100) : 0;
  const pace: PaceReport["pace"] =
    deltaPct <= -15 ? "ahead" : deltaPct >= 15 ? "behind" : "on-track";
  return {
    totalTimeUsedSec: used,
    totalTimeAllottedSec: totalAllotted,
    usedPct: Math.min(100, Math.round((used / Math.max(1, totalAllotted)) * 100)),
    avgSecPerAnswered: avg,
    idealSecPerQ: ideal,
    pace, paceDeltaPct: deltaPct,
    questionsAnswered: answered,
    questionsSkipped: skipped,
    finishedEarlyMin: Math.max(0, Math.round((totalAllotted - used) / 60)),
  };
}

export function timeManagementFor(test: MockTest, attempt: MockAttempt): TimeManagementReport {
  let timeCorrect = 0, timeWrong = 0, timeSkipped = 0;
  let rushed = 0, overthought = 0, quickWins = 0;
  const perQ: { index: number; topic: string; sec: number; correct: boolean }[] = [];
  test.questions.forEach((q, i) => {
    const a = attempt.answers[q.id];
    const sec = secOnQ(q, a);
    const est = q.estimatedSeconds || 60;
    const answered = isAnswered(a);
    const correct = answered && isCorrect(q, a);
    if (!answered) timeSkipped += sec;
    else if (correct) timeCorrect += sec;
    else timeWrong += sec;
    if (answered && sec > 0 && sec < est * 0.5 && !correct) rushed++;
    if (sec > est * 1.5) overthought++;
    if (answered && correct && sec > 0 && sec <= est) quickWins++;
    perQ.push({ index: i + 1, topic: q.topic || q.subject || "General", sec, correct });
  });
  const slowest = [...perQ].sort((a, b) => b.sec - a.sec).slice(0, 5).filter((x) => x.sec > 0);
  const insights: string[] = [];
  if (timeWrong > timeCorrect && timeWrong > 60) {
    insights.push(`You spent ${Math.round(timeWrong / 60)} min on questions you got wrong — more than on correct ones. Consider a firmer skip-and-return rule.`);
  }
  if (rushed >= 2) insights.push(`${rushed} answers were rushed (<50% of expected time) and wrong — slow down on unfamiliar prompts.`);
  if (overthought >= 3) insights.push(`${overthought} questions took over 150% of expected time — mark and move; return with fresh eyes.`);
  if (quickWins >= Math.max(3, Math.round(test.questions.length * 0.3))) {
    insights.push(`${quickWins} quick wins — your recall on familiar territory is strong.`);
  }
  if (!insights.length) insights.push("Time distribution looks balanced across questions.");
  return {
    timeOnCorrectSec: timeCorrect,
    timeOnWrongSec: timeWrong,
    timeOnSkippedSec: timeSkipped,
    rushedCount: rushed,
    overthoughtCount: overthought,
    quickWins,
    slowestQuestions: slowest,
    insights,
  };
}

export function confidenceCalibrationFor(test: MockTest, attempt: MockAttempt): ConfidenceCalibration {
  const rows: Record<"high" | "med" | "low" | "unmarked", { count: number; correct: number }> = {
    high: { count: 0, correct: 0 },
    med: { count: 0, correct: 0 },
    low: { count: 0, correct: 0 },
    unmarked: { count: 0, correct: 0 },
  };
  for (const q of test.questions) {
    const a = attempt.answers[q.id];
    if (!isAnswered(a)) continue;
    const level = (a?.confidence as "high" | "med" | "low" | undefined) || "unmarked";
    rows[level].count++;
    if (isCorrect(q, a)) rows[level].correct++;
  }
  const buckets = (["high", "med", "low", "unmarked"] as const).map((level) => {
    const r = rows[level];
    return {
      level,
      label: level === "high" ? "Confident" : level === "med" ? "Unsure" : level === "low" ? "Guessed" : "Not marked",
      count: r.count,
      correct: r.correct,
      accuracy: r.count ? Math.round((r.correct / r.count) * 100) : 0,
    };
  });
  const highBucket = buckets.find((b) => b.level === "high")!;
  const lowBucket = buckets.find((b) => b.level === "low")!;
  const medBucket = buckets.find((b) => b.level === "med")!;
  const overconfidenceGap = highBucket.count ? Math.round(((highBucket.count - highBucket.correct) / highBucket.count) * 100) : 0;
  const underconfidenceGap = lowBucket.count ? Math.round((lowBucket.correct / lowBucket.count) * 100) : 0;
  const dist =
    (highBucket.count ? Math.abs(highBucket.accuracy - 100) : 0) +
    (lowBucket.count ? Math.abs(lowBucket.accuracy - 0) : 0);
  const calibrationScore = Math.max(0, Math.round(100 - dist / 2));
  let note = "Not enough confidence tags to calibrate — mark confidence on each question next time.";
  const anyTagged = highBucket.count + lowBucket.count + medBucket.count > 0;
  if (anyTagged) {
    if (overconfidenceGap >= 30) note = `Overconfidence signal: ${overconfidenceGap}% of "Confident" answers were wrong — pause to sanity-check assumptions.`;
    else if (underconfidenceGap >= 60) note = `${underconfidenceGap}% of your "Guessed" answers were actually right — trust your reasoning more.`;
    else note = "Your confidence tracks your accuracy well — good self-awareness.";
  }
  return { buckets, overconfidenceGap, underconfidenceGap, calibrationScore, note };
}

export function silentObserverNotes(ctx: {
  accuracy: number;
  pace: PaceReport;
  timeMgmt: TimeManagementReport;
  confidenceCal: ConfidenceCalibration;
  weakTopics: string[];
  strongTopics: string[];
}): ObserverNote[] {
  const notes: ObserverNote[] = [];
  const { accuracy, pace, timeMgmt, confidenceCal, weakTopics, strongTopics } = ctx;

  if (accuracy >= 80) notes.push({ tone: "praise", headline: "Sharp focus today", detail: `You landed ${accuracy}% accuracy — the fundamentals held up under time pressure.` });
  else if (accuracy < 45) notes.push({ tone: "concern", headline: "Foundations need a revisit", detail: `Accuracy came in at ${accuracy}%. Rebuild from the core concepts before the next attempt.` });
  else notes.push({ tone: "observe", headline: "Middle ground", detail: `You held ${accuracy}% accuracy. Turning two or three near-misses into wins will move the needle fast.` });

  if (pace.pace === "behind") notes.push({ tone: "observe", headline: "Pace slipped behind schedule", detail: `Average ${pace.avgSecPerAnswered}s per question versus ~${pace.idealSecPerQ}s ideal. Practise timed sets on your weakest topic to speed up.` });
  else if (pace.pace === "ahead" && accuracy < 70) notes.push({ tone: "concern", headline: "Answering fast, missing detail", detail: `You averaged ${pace.avgSecPerAnswered}s per question — quicker than needed. Slow down on prompts you don't fully parse.` });
  else if (pace.pace === "on-track") notes.push({ tone: "praise", headline: "Rhythm was steady", detail: `You held a clean ${pace.avgSecPerAnswered}s per question — the exam clock was on your side.` });

  if (pace.finishedEarlyMin >= 3 && pace.questionsSkipped > 0) {
    notes.push({ tone: "observe", headline: `${pace.finishedEarlyMin} min left, ${pace.questionsSkipped} skipped`, detail: "Use the buffer — no marks are awarded for finishing early with blanks." });
  }

  if (timeMgmt.timeOnWrongSec > timeMgmt.timeOnCorrectSec && timeMgmt.timeOnWrongSec > 60) {
    notes.push({ tone: "concern", headline: "Time bled into wrong answers", detail: `${Math.round(timeMgmt.timeOnWrongSec / 60)} min went into questions that ended up wrong — a firmer skip rule will protect your score.` });
  }
  if (timeMgmt.rushedCount >= 2) notes.push({ tone: "observe", headline: `${timeMgmt.rushedCount} rushed misses`, detail: "You answered these in under half the expected time and got them wrong. Read once more before locking in." });
  if (timeMgmt.overthoughtCount >= 3) notes.push({ tone: "observe", headline: `${timeMgmt.overthoughtCount} deep-thinks`, detail: "Long stares on a few items — next time, mark and return rather than staying stuck." });

  if (confidenceCal.overconfidenceGap >= 30) {
    notes.push({ tone: "concern", headline: "Overconfident on tricky items", detail: confidenceCal.note });
  } else if (confidenceCal.underconfidenceGap >= 60) {
    notes.push({ tone: "praise", headline: "You're underrating yourself", detail: confidenceCal.note });
  }

  if (strongTopics.length) notes.push({ tone: "praise", headline: `Strong on ${strongTopics.slice(0, 2).join(", ")}`, detail: "Keep this territory warm — one flashcard sweep a week is enough." });
  if (weakTopics.length) notes.push({ tone: "observe", headline: `Weakest chunk: ${weakTopics[0]}`, detail: "Start the next revision block here. Small, focused, then re-test." });

  return notes.slice(0, 7);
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
